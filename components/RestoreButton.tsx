"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { restorePhoto } from "@/actions/restoreAction";

// =============================================================================
// The full multi-stage Replicate pipeline now runs SERVER-SIDE in
// restorePhoto() (actions/restoreAction.ts). The client only uploads the
// original image and invokes the server action, which sequentially runs:
//   Stage 1  physical damage repair  (conditional)
//   Stage 2  high-fidelity face pass (fidelity 0.8)
//   Stage 3  colorization            (conditional)
// then finalizes + charges the credit. Because we no longer poll per-phase,
// progress is shown as staged status messages on a timer.
// =============================================================================

interface RestoreButtonProps {
  file: File;
  onSuccess: (restoredImageUrl: string) => void;
  onError: (errorMessage: string) => void;
}

const STAGE_MESSAGES = [
  "Uploading image securely...",
  "Repairing physical damage & creases...",
  "Enhancing faces (high fidelity)...",
  "Applying colorization...",
  "Finalizing your restoration...",
];

export default function RestoreButton({
  file,
  onSuccess,
  onError,
}: RestoreButtonProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadingText, setLoadingText] = useState("");

  const handleRestore = async () => {
    setIsProcessing(true);
    onError("");
    setLoadingText(STAGE_MESSAGES[0]);

    let ticker: ReturnType<typeof setInterval> | undefined;

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated.");

      // --- Upload original image ---
      const fileExt = file.name.split(".").pop();
      const fileName = `${Math.random().toString(36).substring(2)}.${fileExt}`;
      const filePath = `${user.id}/${fileName}`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("restoration_images")
        .upload(filePath, file);

      if (uploadError) throw new Error("Failed to upload image.");

      // --- Advance staged status while the server pipeline runs ---
      let msgIdx = 1;
      setLoadingText(STAGE_MESSAGES[msgIdx]);
      ticker = setInterval(() => {
        msgIdx = Math.min(msgIdx + 1, STAGE_MESSAGES.length - 1);
        setLoadingText(STAGE_MESSAGES[msgIdx]);
      }, 25000);

      // --- Run the entire server-side restoration pipeline ---
      const result = await restorePhoto(uploadData.path);

      if (!result.success) {
        throw new Error(result.error || "Failed to restore image.");
      }

      if (result.colorizationDegraded) {
        console.warn(
          "Colorization failed; returned the enhanced (uncolorized) result.",
        );
      }

      onSuccess(result.finalUrl);
    } catch (error: any) {
      console.error("Pipeline Error:", error);
      onError(error.message || "Failed to process image.");
      // No refund needed: credits are only charged after a fully successful
      // server-side run, so a failure here means nothing was charged.
    } finally {
      if (ticker) clearInterval(ticker);
      setIsProcessing(false);
      setLoadingText("");
    }
  };

  return (
    <div className="flex flex-col items-end gap-2 ml-4">
      <button
        onClick={handleRestore}
        disabled={isProcessing}
        className="bg-red-brand hover:bg-red-brand-light text-color-white-fresh px-6 py-2 rounded-full font-bold text-sm transition-all drop-shadow-[0px_0px_1px_#fff] whitespace-nowrap flex items-center justify-center min-w-[180px]"
      >
        {isProcessing ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin mr-2 flex-shrink-0" />
            <span className="truncate">{loadingText}</span>
          </>
        ) : (
          "Restore Premium ✨"
        )}
      </button>

      {/* Indeterminate progress while the server pipeline runs */}
      {isProcessing && (
        <div className="w-full min-w-[180px] h-1.5 bg-gray-800 rounded-full overflow-hidden">
          <div className="h-full w-1/3 bg-gradient-to-r from-red-brand to-pink-500 rounded-full animate-pulse" />
        </div>
      )}
    </div>
  );
}
