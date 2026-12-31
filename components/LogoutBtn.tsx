"use client";

import logoutAction from "@/actions/logoutAction";
import { useActionState } from "react";

export default function LogoutBtn({ className }: { className?: string }) {
  const [, onLogout, isPending] = useActionState(logoutAction, { error: null as string | null, success: null });

  return (
    <form action={onLogout}>
      <button
        type="submit"
        disabled={isPending}
        className={className ?? "cursor-pointer text-sm text-graphite-soft transition-colors hover:text-oxblood"}
      >
        {isPending ? "Logging out…" : "Log out"}
      </button>
    </form>
  );
}
