// Account pages and the signed-in dashboard share the paper theme with the
// public site. Auth pages render their own frame (components/auth/AuthShell);
// the dashboard has its own top bar (app/(app)/dashboard/layout.tsx).
export default function AppGroupLayout({ children }: { children: React.ReactNode }) {
  return <div className="paper-theme paper-grain min-h-screen font-sans text-graphite antialiased">{children}</div>;
}
