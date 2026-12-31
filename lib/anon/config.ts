// lib/anon/config.ts
// ----------------------------------------------------------------------------
// Single source of truth for the anonymous (no-account) free restoration
// feature. Every limit is environment driven so cost exposure can be tuned or
// switched off in production WITHOUT a redeploy of application logic.
//
// Server-only module: never import this from a "use client" component.
// ----------------------------------------------------------------------------

function num(raw: string | undefined, fallback: number): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function bool(raw: string | undefined, fallback: boolean): boolean {
  if (raw == null || raw === "") return fallback;
  return raw.toLowerCase() === "true" || raw === "1";
}

export interface AnonConfig {
  /** Master switch for the anonymous free restoration feature. */
  enabled: boolean;
  /** Global AI kill switch — blocks ALL anonymous generation immediately. */
  killSwitch: boolean;
  /** Free restorations allowed per identity per rolling window. */
  freeLimit: number;
  /** Length of the rolling window, in hours. */
  windowHours: number;
  /**
   * Global cap on anonymous generations across ALL visitors in a rolling hour.
   * Bounds total Replicate spend regardless of how many identities appear.
   * 0 disables the hourly cap.
   */
  globalHourlyLimit: number;
  /**
   * Global cap on anonymous generations across ALL visitors in a rolling day.
   * 0 disables the daily cap.
   */
  globalDailyLimit: number;
  /** Hard upload ceiling in bytes. */
  maxFileBytes: number;
  /** Longest allowed edge of the decoded image, in pixels. */
  maxInputDimension: number;
  /** Images are downscaled to this long edge before hitting the models. */
  processDimension: number;
  /** Burst protection: max start requests per IP per minute. */
  requestsPerMinute: number;
  /** Per-Replicate-stage timeout for anonymous runs (ms). */
  stageTimeoutMs: number;
  /** A job still "processing" after this long is reported as failed (ms). */
  jobStaleMs: number;
  /** How long a finished anonymous result stays retrievable (ms). */
  resultTtlMs: number;
  /** Accepted upload mime types. */
  acceptedMimeTypes: readonly string[];
}

export function getAnonConfig(): AnonConfig {
  return {
    enabled: bool(process.env.ANONYMOUS_FREE_ENABLED, false),
    killSwitch: bool(process.env.AI_GENERATION_KILL_SWITCH, false),
    freeLimit: Math.max(0, Math.floor(num(process.env.ANONYMOUS_FREE_LIMIT, 1))),
    windowHours: num(process.env.ANONYMOUS_FREE_WINDOW_HOURS, 24),
    globalHourlyLimit: Math.floor(
      num(process.env.ANONYMOUS_GLOBAL_HOURLY_LIMIT, 20),
    ),
    globalDailyLimit: Math.floor(
      num(process.env.ANONYMOUS_GLOBAL_DAILY_LIMIT, 100),
    ),
    maxFileBytes:
      Math.floor(num(process.env.MAX_ANONYMOUS_FILE_SIZE_MB, 8)) * 1024 * 1024,
    maxInputDimension: Math.floor(
      num(process.env.MAX_ANONYMOUS_IMAGE_DIMENSION, 2000),
    ),
    processDimension: Math.floor(
      num(process.env.ANONYMOUS_PROCESS_DIMENSION, 1600),
    ),
    requestsPerMinute: Math.floor(
      num(process.env.ANONYMOUS_REQUESTS_PER_MINUTE, 6),
    ),
    stageTimeoutMs: Math.floor(
      num(process.env.ANONYMOUS_STAGE_TIMEOUT_MS, 120_000),
    ),
    jobStaleMs: Math.floor(num(process.env.ANONYMOUS_JOB_STALE_MS, 420_000)),
    resultTtlMs: Math.floor(num(process.env.ANONYMOUS_RESULT_TTL_MS, 86_400_000)),
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  };
}

/** Human-readable limits that are safe to render in the UI. */
export interface PublicAnonLimits {
  enabled: boolean;
  freeLimit: number;
  windowHours: number;
  maxFileMb: number;
  maxDimension: number;
  acceptedExtensions: string;
}

export function getPublicAnonLimits(): PublicAnonLimits {
  const cfg = getAnonConfig();
  return {
    enabled: cfg.enabled && !cfg.killSwitch,
    freeLimit: cfg.freeLimit,
    windowHours: cfg.windowHours,
    maxFileMb: Math.round(cfg.maxFileBytes / (1024 * 1024)),
    maxDimension: cfg.maxInputDimension,
    acceptedExtensions: "JPG, PNG, WebP",
  };
}
