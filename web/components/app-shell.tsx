"use client";

import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as Dialog from "@radix-ui/react-dialog";
import { useTheme } from "next-themes";
import {
  Orbit,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ChevronLeft,
  ChevronRight,
  School,
  Sun,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import styles from "./app-shell.module.css";

const NAV = [
  { href: "/dashboard", label: "Дашборд", icon: LayoutDashboard, admin: false },
  { href: "/upload", label: "Загрузка", icon: Upload, admin: false },
  { href: "/classes", label: "Классы", icon: School, admin: true },
  { href: "/teachers", label: "Учителя", icon: Users, admin: true },
];
const PARENT_NAV = [{ href: "/parents", label: "Дашборд", icon: LayoutDashboard }];

const SIDEBAR_KEY = "averia-sidebar-collapsed";

function NavLinks({
  collapsed = false,
  onNavigate,
  readOnly,
  admin,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
  readOnly: boolean;
  admin: boolean;
}) {
  const pathname = usePathname();
  const items = readOnly ? PARENT_NAV : NAV.filter((item) => !item.admin || admin);
  const reduced = useReducedMotion();
  return (
    <nav className="flex flex-col gap-1 px-3">
      {items.map(
        (item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={readOnly ? false : undefined}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              aria-label={item.label}
              className={cn(
                "relative flex h-11 items-center gap-3 rounded-control pl-5 text-sm font-semibold transition-colors",
                active ? "text-ink" : "text-ink2 hover:text-ink hover:bg-paper2/60",
              )}
            >
              {active && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-0 rounded-control bg-paper2/80 shadow-[0_8px_24px_rgba(16,46,89,.12)] ring-1 ring-[var(--glass-edge)]"
                  transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              <item.icon className="relative size-4 shrink-0" />
              <span className={cn("relative", styles.details)}>{item.label}</span>
            </Link>
          );
        },
      )}
    </nav>
  );
}

function Brand({ collapsed = false, onNavigate, readOnly }: {
  collapsed?: boolean; onNavigate?: () => void; readOnly: boolean;
}) {
  return (
    <Link
      href={readOnly ? "/parents" : "/dashboard"}
      prefetch={readOnly ? false : undefined}
      onClick={onNavigate}
      aria-label="Averia"
      title={collapsed ? "Averia" : undefined}
      className="mt-4 mb-11 flex min-w-0 shrink-0 items-center gap-3 pl-[1.125rem]"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--scene)] text-white shadow-[0_12px_28px_rgba(25,77,150,.28)] ring-1 ring-white/25">
        <Orbit className="size-5" />
      </span>
      <span className={cn("leading-tight", styles.details)}>
        <span className="block text-xl leading-6 font-bold tracking-tight">Averia<span className="text-brand">.</span></span>
        <span className="block w-36 text-xs leading-tight whitespace-normal text-ink2">данные об успеваемости</span>
      </span>
    </Link>
  );
}

function UserBlock() {
  const { currentUser, logout } = useStore();
  const router = useRouter();
  if (!currentUser) return null;
  const role = currentUser.role === "admin" ? "админ" : "учитель";
  const identity = `${currentUser.name}, ${currentUser.email}, ${role}`;
  return (
    <div className="px-3 pb-4">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Меню пользователя: ${identity}`}
            title={identity}
            className={cn(
              "flex w-full cursor-pointer items-center gap-2.5 border border-[var(--glass-edge)] bg-[var(--glass)] py-2.5 pr-2 pl-[calc(0.75rem-1px)] text-left shadow-[var(--shadow-1)] hover:bg-paper2",
              styles.account,
            )}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              {currentUser.name.slice(0, 1)}
            </span>
            <span className={cn("flex flex-1 flex-col items-start gap-0.5", styles.details)}>
              <span className="w-full truncate text-sm font-medium">{currentUser.name}</span>
              <span className="w-full truncate text-xs text-ink2">{currentUser.email}</span>
              <Badge variant="secondary">{role}</Badge>
            </span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-60">
          <DropdownMenuLabel className="space-y-1 [overflow-wrap:anywhere]">
            <span className="block text-ink">{currentUser.name}</span>
            <span className="block font-normal">{currentUser.email}</span>
            <Badge variant="secondary">{role}</Badge>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={async () => {
              await logout();
              router.replace("/login");
            }}
          >
            <LogOut /> Выйти
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function ShellAction({ label, className = "rounded-control", ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      {...props}
      type="button"
      aria-label={label}
      title={label}
      className={cn(styles.action, className)}
    />
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const reduced = useReducedMotion();
  return (
    <ShellAction
      label={dark ? "Светлая тема" : "Тёмная тема"}
      className={styles.theme}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <AnimatePresence initial={false}>
        <motion.span
          key={dark ? "sun" : "moon"}
          initial={reduced ? false : { rotate: -35, opacity: 0 }}
          animate={{ rotate: 0, opacity: 1 }}
          exit={reduced ? undefined : { rotate: 35, opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.14 }}
          className="col-start-1 row-start-1 flex"
        >
          {dark ? <Sun /> : <Moon />}
        </motion.span>
      </AnimatePresence>
    </ShellAction>
  );
}

export function AppShell({ children, readOnly = false, admin = false }: {
  children: ReactNode; readOnly?: boolean; admin?: boolean;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resizing, setResizing] = useState(false);
  // AppLayout mounts the shell after hydration. The first frame can use the saved width.
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem(SIDEBAR_KEY) === "1";
    } catch {
      return false;
    }
  });

  // Wrapping controls above the viewport must not move the page during the
  // 260 ms resize. Restart the grace period on reversal; scrolling stays enabled.
  useEffect(() => {
    if (!resizing) return;
    const timer = window.setTimeout(() => setResizing(false), 320);
    return () => window.clearTimeout(timer);
  }, [collapsed, resizing]);

  useEffect(() => {
    if (!mobileOpen) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => { if (desktop.matches) setMobileOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [mobileOpen]);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setResizing(true);
    setCollapsed(next);
    try {
      localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
    } catch {
      // Storage can be disabled. Keep the menu functional for this session.
    }
  };

  return (
    <div
      className={cn("relative z-10 grid min-h-screen", styles.shell)}
      data-collapsed={collapsed}
      style={{ overflowAnchor: resizing ? "none" : undefined }}
    >
      {/* desktop sidebar — collapsible to a narrow rail */}
      <aside
        id="primary-sidebar"
        className="sticky top-0 z-30 hidden h-dvh min-w-0 self-start bg-[var(--glass)] shadow-[8px_0_48px_rgba(20,48,89,.08)] ring-1 ring-[var(--glass-edge)] backdrop-blur-2xl lg:block"
      >
        <div className="flex h-full flex-col overflow-x-hidden overflow-y-auto">
          <Brand readOnly={readOnly} collapsed={collapsed} />
          <NavLinks readOnly={readOnly} admin={admin} collapsed={collapsed} />
          <div className="mt-auto shrink-0 pt-6">
            <div className="flex pb-3 pl-[1.125rem]">
              <ThemeToggle />
            </div>
            {!readOnly && <UserBlock />}
          </div>
        </div>
        <ShellAction
          label={collapsed ? "Развернуть меню" : "Свернуть меню"}
          className={cn("rounded-control", styles.edge)}
          aria-expanded={!collapsed}
          aria-controls="primary-sidebar"
          onClick={toggleCollapsed}
        >
          {collapsed ? <ChevronRight /> : <ChevronLeft />}
        </ShellAction>
      </aside>

      <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <div className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--glass-edge)] bg-[var(--glass)] px-4 backdrop-blur-2xl lg:hidden">
          <Dialog.Trigger asChild>
            <ShellAction label="Меню"><Menu /></ShellAction>
          </Dialog.Trigger>
          <span className="flex items-center gap-2 text-base font-bold"><Orbit className="size-5 text-brand" /> Averia</span>
          <ThemeToggle />
        </div>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-[var(--scrim)] duration-200 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=closed]:fade-out-0" />
          <Dialog.Content
            asChild
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-full flex-col overflow-y-auto bg-paper shadow-xl duration-200 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:slide-in-from-left motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=closed]:slide-out-to-left"
          >
            <aside>
              <Dialog.Title className="sr-only">Главное меню</Dialog.Title>
              <div className="flex items-center justify-between pr-3">
                <Brand readOnly={readOnly} onNavigate={() => setMobileOpen(false)} />
                <Dialog.Close asChild>
                  <ShellAction label="Закрыть"><X /></ShellAction>
                </Dialog.Close>
              </div>
              <NavLinks readOnly={readOnly} admin={admin} onNavigate={() => setMobileOpen(false)} />
              {!readOnly && (
                <div className="mt-auto pt-6">
                  <UserBlock />
                </div>
              )}
            </aside>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <main className="min-w-0 px-4 pt-24 pb-20 sm:px-7 lg:px-12 lg:pt-12">
        <div className="mx-auto max-w-[1480px]">{children}</div>
      </main>
    </div>
  );
}
