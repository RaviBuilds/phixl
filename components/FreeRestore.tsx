"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useDropzone, type FileRejection } from "react-dropzone";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Download,
  ImageIcon,
  Loader2,
  Lock,
  RefreshCw,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import CompareSlider from "@/components/CompareSlider";
import Turnstile from "@/components/Turnstile";
import { cn } from "@/utils/cn";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface FreeRestoreLimits {
  enabled: boolean;
  freeLimit: number;
  windowHours: number;
  maxFileMb: number;
  maxDimension: number;
  acceptedExtensions: string;
}

interface FreeRestoreProps {
  limits: FreeRestoreLimits;
  turnstileSiteKey: string | null;
  /** Signed-in visitors are sent to the paid flow instead of the free one. */
  isAuthenticated: boolean;
}

type Phase = "idle" | "ready" | "submitting" | "processing" | "success" | "error";

interface FailureState {
  code: string;
  message: string;
}

const JOB_STORAGE_KEY = "phixl:anon-job";
const POLL_INTERVAL_MS = 2500;
const CLIENT_GIVE_UP_MS = 8 * 60 * 1000;

/**
 * Honest staged progress. Each stage is a real phase of the server pipeline
 * (triage → damage repair → face/detail pass → encode + deliver); the times are
 * typical, and the bar approaches but never reaches 100% until the job actually
 * reports success. No endless spinner, no fake completion.
 */
const STAGES = [
  { label: "Analyzing photo", startsAt: 0 },
  { label: "Repairing damage", startsAt: 12 },
  { label: "Enhancing details", startsAt: 55 },
  { label: "Preparing restored image", startsAt: 105 },
] as const;

const TYPICAL_DURATION_SECONDS = 150;

function newRequestId(): string {
  const raw =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return raw.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function FreeRestore({
  limits,
  turnstileSiteKey,
  isAuthenticated,
}: FreeRestoreProps): React.ReactElement {
  const [phase, setPhase] = useState<Phase>("idle");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [recovered, setRecovered] = useState(false);

  const requestIdRef = useRef<string>(newRequestId());
  const inFlightRef = useRef(false);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedAtRef = useRef<number>(0);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const clearStoredJob = useCallback(() => {
    try {
      window.sessionStorage.removeItem(JOB_STORAGE_KEY);
    } catch {
      /* storage can be unavailable (private mode) — not fatal */
    }
  }, []);

  // --- Poll a job until it reaches a terminal state --------------------------
  const poll = useCallback(
    async (jobId: string) => {
      try {
        const res = await fetch(
          `/api/restore/anonymous?jobId=${encodeURIComponent(jobId)}`,
          { cache: "no-store" },
        );

        if (res.status === 404) {
          clearStoredJob();
          setFailure({
            code: "NOT_FOUND",
            message: "That restoration is no longer available.",
          });
          setPhase("error");
          return;
        }

        const data = (await res.json()) as {
          status?: string;
          resultUrl?: string | null;
          code?: string;
          message?: string;
        };

        if (data.status === "succeeded" && data.resultUrl) {
          stopPolling();
          clearStoredJob();
          setResultUrl(data.resultUrl);
          setPhase("success");
          return;
        }

        if (data.status === "failed") {
          stopPolling();
          clearStoredJob();
          // A failed run does not consume the free restoration, so the visitor
          // can genuinely try again.
          requestIdRef.current = newRequestId();
          setFailure({
            code: data.code ?? "PROCESSING_FAILED",
            message:
              data.message ??
              "The restoration could not be completed. Please try again.",
          });
          setPhase("error");
          return;
        }

        if (Date.now() - startedAtRef.current > CLIENT_GIVE_UP_MS) {
          stopPolling();
          clearStoredJob();
          setFailure({
            code: "PROCESSING_TIMEOUT",
            message:
              "This is taking longer than expected. Please try again in a few minutes.",
          });
          setPhase("error");
          return;
        }

        pollTimerRef.current = setTimeout(() => poll(jobId), POLL_INTERVAL_MS);
      } catch {
        // Transient network blip — keep polling, the job is server-side.
        pollTimerRef.current = setTimeout(() => poll(jobId), POLL_INTERVAL_MS);
      }
    },
    [clearStoredJob, stopPolling],
  );

  const beginPolling = useCallback(
    (jobId: string, startedAt: number) => {
      startedAtRef.current = startedAt;
      setPhase("processing");
      try {
        window.sessionStorage.setItem(
          JOB_STORAGE_KEY,
          JSON.stringify({ jobId, startedAt }),
        );
      } catch {
        /* non-fatal */
      }
      stopPolling();
      pollTimerRef.current = setTimeout(() => poll(jobId), 1200);
    },
    [poll, stopPolling],
  );

  // --- Resume after a refresh -----------------------------------------------
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.sessionStorage.getItem(JOB_STORAGE_KEY);
    } catch {
      return;
    }
    if (!stored) return;

    try {
      const { jobId, startedAt } = JSON.parse(stored) as {
        jobId: string;
        startedAt: number;
      };
      if (!jobId || Date.now() - startedAt > CLIENT_GIVE_UP_MS) {
        clearStoredJob();
        return;
      }
      setRecovered(true);
      setElapsed(Math.floor((Date.now() - startedAt) / 1000));
      beginPolling(jobId, startedAt);
    } catch {
      clearStoredJob();
    }
    // Intentionally runs once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Elapsed timer for staged messaging ----------------------------------
  useEffect(() => {
    if (phase !== "processing" && phase !== "submitting") return;
    const id = setInterval(() => {
      setElapsed(Math.floor((Date.now() - (startedAtRef.current || Date.now())) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => () => stopPolling(), [stopPolling]);

  // Revoke the object URL when it is replaced or the component unmounts.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // --- File selection -------------------------------------------------------
  const onDrop = useCallback(
    (accepted: File[], rejections: FileRejection[]) => {
      if (rejections.length > 0) {
        const reason = rejections[0].errors[0]?.code;
        setFailure({
          code: "CLIENT_VALIDATION",
          message:
            reason === "file-too-large"
              ? `That file is over the ${limits.maxFileMb}MB limit for free restorations.`
              : `Please choose a ${limits.acceptedExtensions} image.`,
        });
        setPhase("error");
        return;
      }
      const next = accepted[0];
      if (!next) return;

      setPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return URL.createObjectURL(next);
      });
      setFile(next);
      setResultUrl(null);
      setFailure(null);
      setRecovered(false);
      requestIdRef.current = newRequestId();
      setPhase("ready");
    },
    [limits.acceptedExtensions, limits.maxFileMb],
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    multiple: false,
    accept: {
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
      "image/webp": [".webp"],
    },
    maxSize: limits.maxFileMb * 1024 * 1024,
    noClick: true,
    noKeyboard: true,
    disabled: phase === "submitting" || phase === "processing",
  });

  const reset = useCallback(() => {
    stopPolling();
    clearStoredJob();
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    setFile(null);
    setResultUrl(null);
    setFailure(null);
    setElapsed(0);
    setRecovered(false);
    requestIdRef.current = newRequestId();
    inFlightRef.current = false;
    setPhase("idle");
  }, [clearStoredJob, stopPolling]);

  // --- Submit ---------------------------------------------------------------
  const submit = useCallback(async () => {
    if (!file) return;
    // Idempotency, client side: one user action can only ever be in flight once.
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    setFailure(null);
    startedAtRef.current = Date.now();
    setElapsed(0);
    setPhase("submitting");

    const body = new FormData();
    body.set("file", file);
    body.set("requestId", requestIdRef.current);
    if (turnstileToken) body.set("turnstileToken", turnstileToken);

    try {
      const res = await fetch("/api/restore/anonymous", {
        method: "POST",
        body,
      });

      const data = (await res.json().catch(() => ({}))) as {
        jobId?: string;
        status?: string;
        resultUrl?: string | null;
        code?: string;
        message?: string;
      };

      if (res.ok || res.status === 202) {
        if (data.status === "succeeded" && data.resultUrl) {
          setResultUrl(data.resultUrl);
          setPhase("success");
          return;
        }
        if (data.jobId) {
          beginPolling(data.jobId, startedAtRef.current);
          return;
        }
      }

      // A live job for this visitor already exists (retry / double submit):
      // attach to it instead of starting a second generation.
      if (res.status === 409 && data.code === "JOB_IN_PROGRESS" && data.jobId) {
        beginPolling(data.jobId, startedAtRef.current);
        return;
      }

      // Server-reported failure: the previous request id is spent, so a retry
      // needs a fresh one.
      requestIdRef.current = newRequestId();
      setFailure({
        code: data.code ?? "BAD_REQUEST",
        message:
          data.message ?? "Something went wrong. Please try again in a moment.",
      });
      setPhase("error");
    } catch {
      // No response at all — keep the SAME request id so a retry is idempotent
      // and cannot create a second generation if the first one landed.
      setFailure({
        code: "NETWORK",
        message:
          "We couldn't reach the server. Check your connection and try again.",
      });
      setPhase("error");
    } finally {
      inFlightRef.current = false;
      if (turnstileSiteKey) setTurnstileToken(null);
    }
  }, [beginPolling, file, turnstileSiteKey, turnstileToken]);

  // --- Download -------------------------------------------------------------
  const download = useCallback(async () => {
    if (!resultUrl) return;
    try {
      const res = await fetch(resultUrl);
      if (!res.ok) throw new Error("download failed");
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = `phixl-restored-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(href);
    } catch {
      window.open(resultUrl, "_blank", "noopener");
    }
  }, [resultUrl]);

  // -------------------------------------------------------------------------
  // Signed-in visitors: no free allowance, straight to the credit flow.
  // -------------------------------------------------------------------------
  if (isAuthenticated) {
    return (
      <div className="glass rounded-2xl p-6 sm:p-8">
        <p className="text-sm font-medium text-ink">
          You&apos;re signed in.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-ink-subtle">
          Upload and restore photos from your dashboard, where your credits and
          restoration history live.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-pink to-brand-rose px-6 py-3 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(236,72,153,0.55)] transition hover:brightness-110"
        >
          Open your dashboard
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Feature switched off (flag or kill switch).
  // -------------------------------------------------------------------------
  if (!limits.enabled) {
    return (
      <div className="glass rounded-2xl p-6 sm:p-8">
        <p className="text-sm font-medium text-ink">
          Free restoration is paused right now
        </p>
        <p className="mt-2 text-sm leading-relaxed text-ink-subtle">
          We&apos;re at capacity. Create an account to restore photos with
          credits, or check back shortly.
        </p>
        <Link
          href="/register"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-pink to-brand-rose px-6 py-3 text-base font-semibold text-white transition hover:brightness-110"
        >
          Create an account
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Success
  // -------------------------------------------------------------------------
  if (phase === "success" && resultUrl) {
    return (
      <div className="glass rounded-2xl p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/15">
              <Check className="h-5 w-5 text-emerald-400" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">
                Your restoration is ready
              </p>
              <p className="text-xs text-ink-subtle">
                Free restorations include a Phixl watermark.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={download}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-pink to-brand-rose px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            <Download className="h-4 w-4" />
            Download
          </button>
        </div>

        {previewUrl ? (
          <CompareSlider
            before={previewUrl}
            after={resultUrl}
            beforeAlt="Your original photo before AI restoration"
            afterAlt="Your photo after AI restoration with Phixl"
            aspectClassName="aspect-[4/3]"
            unoptimized
            beforeLabel="Your original"
            afterLabel="Restored"
          />
        ) : (
          <div className="space-y-3">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-white/10 bg-surface-1">
              <Image
                src={resultUrl}
                alt="Your photo after AI restoration with Phixl"
                fill
                unoptimized
                sizes="(max-width: 768px) 100vw, 640px"
                className="object-contain"
              />
            </div>
            {recovered && (
              <p className="text-xs text-ink-subtle">
                We picked your restoration back up after the page reloaded. The
                side-by-side comparison needs the original from this device, so
                only the restored image is shown.
              </p>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-subtle">
            That was your free restoration. Credits remove the watermark and let
            you restore more photos.
          </p>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-pink to-brand-rose px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
            >
              Get credits
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={reset}
              className="glass inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-white/[0.07]"
            >
              <RefreshCw className="h-4 w-4" />
              Start over
            </button>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Processing
  // -------------------------------------------------------------------------
  if (phase === "submitting" || phase === "processing") {
    const activeIndex = STAGES.reduce(
      (index, stage, i) => (elapsed >= stage.startsAt ? i : index),
      0,
    );
    const progress = Math.min(
      94,
      Math.round((elapsed / TYPICAL_DURATION_SECONDS) * 100),
    );

    return (
      <div className="glass rounded-2xl p-6 sm:p-8" role="status" aria-live="polite">
        <div className="flex items-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin text-brand-rose" />
          <p className="text-sm font-semibold text-ink">
            {phase === "submitting"
              ? "Uploading your photo…"
              : STAGES[activeIndex].label}
          </p>
        </div>

        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-pink to-brand-rose transition-all duration-700 ease-out"
            style={{ width: `${Math.max(6, progress)}%` }}
          />
        </div>

        <ol className="mt-6 space-y-3">
          {STAGES.map((stage, index) => {
            const done = index < activeIndex;
            const active = index === activeIndex && phase === "processing";
            return (
              <li
                key={stage.label}
                className={cn(
                  "flex items-center gap-3 text-sm transition-colors",
                  done && "text-ink-subtle",
                  active && "text-ink",
                  !done && !active && "text-ink-subtle/60",
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                    done && "border-emerald-400/40 bg-emerald-400/15",
                    active && "border-brand-pink/50 bg-brand-pink/15",
                    !done && !active && "border-white/15",
                  )}
                >
                  {done ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : active ? (
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-rose" />
                  ) : null}
                </span>
                {stage.label}
              </li>
            );
          })}
        </ol>

        <p className="mt-6 text-xs leading-relaxed text-ink-subtle">
          This usually takes one to three minutes. You can stay on this page —
          if it reloads, we&apos;ll pick your restoration back up.
        </p>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Idle / ready / error
  // -------------------------------------------------------------------------
  const showUpsell =
    failure?.code === "FREE_LIMIT_REACHED" || failure?.code === "AUTHENTICATED";

  return (
    <div className="w-full">
      {failure && (
        <div
          className={cn(
            "mb-4 flex items-start gap-3 rounded-xl border p-4",
            showUpsell
              ? "border-brand-pink/30 bg-brand-pink/[0.08]"
              : "border-amber-400/30 bg-amber-400/[0.08]",
          )}
          role="alert"
        >
          {showUpsell ? (
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-rose" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          )}
          <div className="flex-1">
            <p className="text-sm leading-relaxed text-ink">
              {failure.message}
            </p>
            {showUpsell && (
              <div className="mt-3 flex flex-wrap gap-3">
                <Link
                  href={failure.code === "AUTHENTICATED" ? "/dashboard" : "/register"}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-pink to-brand-rose px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
                >
                  {failure.code === "AUTHENTICATED"
                    ? "Open dashboard"
                    : "Get 15 restorations — $2.99"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="#pricing"
                  className="inline-flex items-center rounded-full px-4 py-2 text-sm font-semibold text-ink-subtle transition hover:text-ink"
                >
                  See pricing
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      <div
        {...getRootProps()}
        className={cn(
          "relative rounded-2xl border border-dashed p-6 transition-colors duration-200 sm:p-8",
          isDragActive
            ? "border-brand-pink/70 bg-brand-pink/[0.07]"
            : "border-white/15 bg-white/[0.02]",
        )}
      >
        <input {...getInputProps()} />

        {previewUrl && file ? (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-xl border border-white/10 bg-surface-1 sm:h-24 sm:w-32">
              <Image
                src={previewUrl}
                alt="Preview of the photo you selected"
                fill
                unoptimized
                sizes="128px"
                className="object-cover"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 shrink-0 text-brand-rose" />
                <span className="truncate text-sm text-ink">{file.name}</span>
                <button
                  type="button"
                  onClick={reset}
                  aria-label="Remove selected photo"
                  className="ml-auto rounded-full p-1.5 text-ink-subtle transition hover:bg-white/10 hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-ink-subtle">
                {(file.size / (1024 * 1024)).toFixed(1)}MB · ready to restore
              </p>

              {turnstileSiteKey && (
                <Turnstile
                  siteKey={turnstileSiteKey}
                  onToken={setTurnstileToken}
                  className="mt-3"
                />
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={submit}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-pink to-brand-rose px-6 py-3 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(236,72,153,0.55)] transition hover:brightness-110 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  Restore Photo Free
                </button>
                <button
                  type="button"
                  onClick={open}
                  className="text-sm font-medium text-ink-subtle underline-offset-4 transition hover:text-ink hover:underline"
                >
                  Choose a different photo
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/10 bg-white/[0.04]">
              <UploadCloud className="h-6 w-6 text-brand-rose" />
            </span>

            <div>
              <p className="text-base font-semibold text-ink sm:text-lg">
                {isDragActive
                  ? "Drop your photo to begin"
                  : "Drop an old photo here"}
              </p>
              <p className="mt-1 text-sm text-ink-subtle">
                {limits.acceptedExtensions} · up to {limits.maxFileMb}MB · no
                account needed
              </p>
            </div>

            <button
              type="button"
              onClick={open}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-pink to-brand-rose px-7 py-3.5 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(236,72,153,0.55)] transition hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" />
              Restore Photo Free
            </button>

            <a
              href="#how-it-works"
              className="text-sm font-medium text-ink-subtle underline-offset-4 transition hover:text-ink hover:underline"
            >
              See how it works
            </a>
          </div>
        )}
      </div>

      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink-subtle">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          {limits.freeLimit} free restoration every {limits.windowHours} hours,
          no account required. Your photo is sent to our AI provider to perform
          the restoration; for free restorations Phixl does not store your
          original in its own storage. Only upload photos you have the right to
          use.
        </span>
      </p>
    </div>
  );
}
