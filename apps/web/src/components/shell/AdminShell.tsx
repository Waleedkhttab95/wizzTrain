"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ADMIN_LABEL } from "@/components/admin/adminCopy";
import { ChangePasswordDialog } from "@/components/ui/ChangePasswordDialog";
import { cn } from "@/components/ui/cn";
import { useAuth } from "@/lib/auth";
import { initials } from "@/lib/format";
import { sectionDot } from "@/lib/palette";
import { Brand } from "./Brand";
import { Glow } from "./Glow";

/**
 * The operator's shell.
 *
 * Deliberately the coach shell's layout with a different rail, rather than a
 * new design: an operator opening this for the first time should recognise
 * where they are, and a console that looks like a different product invites
 * the belief that it is one.
 *
 * What is different is the one thing that should be — the rail carries a
 * standing reminder of what this account can reach, because an operator
 * logged in here is logged in across every coach on the platform.
 */
interface NavItem {
  href: string;
  label: string;
  dot: string;
  /** Light up for nested routes too — a coach's page still means "المدربون". */
  prefix?: boolean;
}

const NAV: NavItem[] = [
  { href: "/admin", label: "لوحة المنصة", dot: sectionDot.indigo },
  {
    href: "/admin/coaches",
    label: "المدربون",
    dot: sectionDot.green,
    prefix: true,
  },
  { href: "/admin/trainees", label: "المتدربون", dot: sectionDot.amber },
  { href: "/admin/audit", label: "سجل الإجراءات", dot: sectionDot.teal },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const pathname = usePathname();
  const phoneNav = useRef<HTMLElement>(null);

  useEffect(() => {
    phoneNav.current
      ?.querySelector("[aria-current]")
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [pathname]);

  const isActive = (item: NavItem) =>
    item.prefix ? pathname.startsWith(item.href) : pathname === item.href;

  return (
    <div className="relative flex min-h-dvh">
      <Glow />

      <aside className="sticky top-0 z-2 hidden h-dvh w-[252px] flex-none flex-col gap-[26px] overflow-y-auto bg-surface-alt px-4 py-[22px] md:flex">
        <Brand className="px-1.5" />

        <nav className="flex flex-col gap-1.5">
          {NAV.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-full px-3.5 py-3 text-start",
                  "font-[family-name:var(--font-display)] text-[16px] font-bold",
                  "transition-colors duration-150",
                  active
                    ? "bg-surface text-accent-pressed shadow-[0_1px_2px_rgba(0,0,0,.08)]"
                    : "text-text hover:bg-surface/60",
                )}
              >
                <span
                  className="size-[9px] flex-none rounded-full"
                  style={{ background: item.dot }}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* The standing reminder. Not decoration — it is the only thing on
            screen that says this session is not scoped to one coach. */}
        <div className="mt-auto flex flex-col gap-2 rounded-[14px] bg-surface p-4">
          <p className="font-[family-name:var(--font-display)] text-[17px] font-bold">
            صلاحية على المنصة كاملة
          </p>
          <p className="text-[13px] leading-relaxed text-text-muted">
            هذه الشاشات تقرأ بيانات كل المدربين. كل إجراء تنفّذه هنا يُحفظ باسمك
            في سجل الإجراءات.
          </p>
          <Link
            href="/admin/audit"
            className="mt-1 flex min-h-10 items-center self-start rounded-full border border-line px-4 text-[13.5px] font-semibold transition-colors hover:bg-surface-alt"
          >
            افتح السجل
          </Link>
        </div>

        <div className="flex flex-col gap-2 px-1.5">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 flex-none place-items-center rounded-full bg-accent-tint text-[14px] font-bold text-accent-tint-ink">
              {initials(user?.name ?? "")}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">{user?.name}</p>
              <p className="text-[12px] text-text-faint">{ADMIN_LABEL}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setPasswordOpen(true)}
              className="min-h-10 text-[13px] font-semibold text-text-muted transition-colors hover:text-accent-pressed"
            >
              كلمة المرور
            </button>
            <button
              onClick={logout}
              className="min-h-10 text-[13px] font-semibold text-text-muted transition-colors hover:text-accent-pressed"
            >
              خروج
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-bg/90 px-4 py-3 backdrop-blur md:hidden">
          <Brand size={30} markOnly />
          <div className="flex gap-2">
            <button
              onClick={() => setPasswordOpen(true)}
              className="min-h-11 rounded-full px-3.5 text-[13px] font-semibold text-text-muted"
            >
              كلمة المرور
            </button>
            <button
              onClick={logout}
              className="min-h-11 rounded-full border border-line px-3.5 text-[13px] font-semibold text-text-muted"
            >
              خروج
            </button>
          </div>
        </header>

        <nav
          ref={phoneNav}
          className="relative z-1 flex gap-2 overflow-x-auto border-b border-border px-4 py-2.5 md:hidden"
        >
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item) ? "page" : undefined}
              className={cn(
                "flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3.5 text-[13.5px] font-semibold transition-colors",
                isActive(item)
                  ? "bg-accent-tint-2 text-accent-pressed"
                  : "text-text-muted",
              )}
            >
              <span
                className="size-2 flex-none rounded-full"
                style={{ background: item.dot }}
              />
              {item.label}
            </Link>
          ))}
        </nav>

        <main className="relative z-1 min-w-0 flex-1 px-4 pt-6 pb-14 md:px-10 md:pt-8">
          {children}
        </main>
      </div>

      <ChangePasswordDialog
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
      />
    </div>
  );
}
