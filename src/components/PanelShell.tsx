"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  ClipboardCopy,
  FileText,
  Globe,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Settings,
  Shield,
  Users,
  X,
} from "lucide-react";
import type { SessionUser, UserRole } from "@/lib/roles";
import { ROLE_LABELS } from "@/lib/roles";
import { ThemeToggle } from "./ThemeToggle";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/painel",
    label: "Visão Geral",
    icon: LayoutDashboard,
    roles: ["ADMIN", "CONTINGENTE", "PESSOAL"],
  },
  {
    href: "/painel/escala",
    label: "Escala Mensal & Pré-Escala",
    icon: CalendarDays,
    roles: ["ADMIN", "CONTINGENTE", "PESSOAL"],
  },
  {
    href: "/painel/aditamentos",
    label: "Aditamentos (ADT)",
    icon: FileText,
    roles: ["ADMIN", "CONTINGENTE"],
  },
  {
    href: "/painel/sisbol",
    label: "Gerador SISBOL",
    icon: ClipboardCopy,
    roles: ["ADMIN", "PESSOAL", "CONTINGENTE"],
  },
  {
    href: "/painel/militares",
    label: "Efetivo (Militares)",
    icon: Users,
    roles: ["ADMIN", "CONTINGENTE", "PESSOAL"],
  },
  {
    href: "/painel/funcoes",
    label: "Funções e Seções",
    icon: ListChecks,
    roles: ["ADMIN"],
  },
  {
    href: "/painel/configuracoes",
    label: "Contas e Cabeçalho",
    icon: Settings,
    roles: ["ADMIN", "CONTINGENTE"],
  },
];

export function PanelShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-4 h-16 flex items-center gap-3 border-b border-zinc-200 dark:border-zinc-800">
        <div className="h-9 w-9 rounded-xl bg-olive-700 text-white flex items-center justify-center shrink-0">
          <Shield className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
            SisEscala <span className="text-olive-700 dark:text-olive-400">HMASP</span>
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
            Gestão Militar
          </p>
        </div>
      </div>

      <nav className="flex-1 p-2.5 space-y-0.5 overflow-y-auto">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/painel"
              ? pathname === "/painel"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-all ${
                active
                  ? "bg-olive-700/10 dark:bg-olive-500/15 text-olive-900 dark:text-olive-200 font-semibold"
                  : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70"
              }`}
            >
              {active && (
                <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-olive-700 dark:bg-olive-400" />
              )}
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-olive-700 dark:text-olive-400" : "text-zinc-500 dark:text-zinc-400"
                }`}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <Globe className="h-4 w-4" />
          Página Pública
        </Link>

        <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3">
          <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
            {user.name}
          </p>
          <p className="text-[11px] text-olive-700 dark:text-olive-400 font-medium truncate">
            {ROLE_LABELS[user.role]}
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300 hover:border-rose-200 dark:hover:border-rose-800 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-page)]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-zinc-200/80 dark:border-zinc-800/80 fluent-mica z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-68 max-w-[85vw] bg-white dark:bg-zinc-950 h-full shadow-xl z-10">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 h-16 border-b border-zinc-200 dark:border-zinc-800 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200"
              aria-label="Abrir menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 hidden sm:inline">
              {ROLE_LABELS[user.role]}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
