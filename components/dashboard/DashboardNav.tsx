"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/utils/cn";

const TABS = [
  { href: "/dashboard", label: "Restore" },
  { href: "/dashboard/gallery", label: "Gallery" },
  { href: "/dashboard/profile", label: "Account" },
];

export default function DashboardNav() {
  const path = usePathname();
  return (
    <nav aria-label="Dashboard" className="flex gap-7 overflow-x-auto">
      {TABS.map((t) => {
        const active = path === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "whitespace-nowrap border-b-2 py-4 text-[15px] transition-colors",
              active ? "border-oxblood text-graphite" : "border-transparent text-graphite-soft hover:text-graphite",
            )}
          >
            {t.label}
          </Link>
        );
      })}
      <Link href="/photo-lab" className="whitespace-nowrap border-b-2 border-transparent py-4 text-[15px] text-graphite-soft hover:text-graphite">
        Photo Lab
      </Link>
    </nav>
  );
}
