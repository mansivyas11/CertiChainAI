import { Link, Navigate, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Users,
  FilePlus2,
  FileBadge,
  ScanSearch,
  UserCircle,
  LogOut,
  Menu,
  X,
  Lock,
  Award,
} from "lucide-react";
import { useApp } from "@/lib/app-store";
import type { Role } from "@/lib/mock-data";
import { Logo, Spinner } from "./brand";

const NAV = {
  INSTITUTION: [
    { to: "/institution/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/institution/students", label: "Students", icon: Users },
    { to: "/institution/certificates/new", label: "Issue Certificate", icon: FilePlus2 },
    { to: "/institution/certificates", label: "Certificates", icon: FileBadge },
    { to: "/verify", label: "Verification", icon: ScanSearch },
  ],
  STUDENT: [
    { to: "/student/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/student/certificates", label: "My Certificates", icon: Award },
    { to: "/verify", label: "Verification", icon: ScanSearch },
  ],
} as const;

export function Protected({ role, children }: { role: Role; children: ReactNode }) {
  const app = useApp();
  if (!app.hydrated)
    return (
      <div className="grid min-h-screen place-items-center text-muted-foreground">
        <Spinner />
      </div>
    );
  if (!app.user) {
    return (
      <Navigate to={role === "INSTITUTION" ? "/institution/login" : "/student/login"} replace />
    );
  }
  if (app.user.role !== role) {
    const back =
      app.user.role === "STUDENT"
        ? { to: "/student/dashboard", label: "Return to Student Dashboard" }
        : { to: "/institution/dashboard", label: "Return to Institution Dashboard" };
    return (
      <div className="grid min-h-screen place-items-center px-4">
        <div className="card max-w-md p-8 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-warning-soft text-warning">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-2xl font-bold">Access Restricted</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            You don't have permission to access this page.
          </p>
          <Link to={back.to} className="btn btn-primary mt-6">
            {back.label}
          </Link>
        </div>
      </div>
    );
  }
  return <Shell role={role}>{children}</Shell>;
}

function Shell({ role, children }: { role: Role; children: ReactNode }) {
  const { user, logout } = useApp();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const doLogout = () => {
    logout();
    navigate({ to: "/", replace: true });
  };

  const nav = (
    <nav className="flex h-full flex-col gap-1 p-4">
      <div className="mb-6 px-2 pt-1">
        <Logo tone="dark" />
      </div>
      <p className="px-3 pb-2 text-[10px] font-bold tracking-[0.2em] text-ink-foreground/50">
        {role === "INSTITUTION" ? "INSTITUTION" : "STUDENT"}
      </p>
      {NAV[role].map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          onClick={() => setOpen(false)}
          activeOptions={{ exact: true }}
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-ink-foreground/70 transition hover:bg-ink-foreground/10 hover:text-ink-foreground"
          activeProps={{ className: "!bg-ink-foreground/15 !text-ink-foreground" }}
        >
          <Icon className="h-4 w-4" /> {label}
        </Link>
      ))}
      <div className="mt-auto space-y-1 border-t border-ink-foreground/10 pt-4">
        <div className="flex items-center gap-3 px-3 py-2 text-sm text-ink-foreground/80">
          <UserCircle className="h-4 w-4" />
          <span className="min-w-0">
            <span className="block truncate font-semibold text-ink-foreground">{user?.name}</span>
            <span className="block truncate text-xs">{user?.email}</span>
          </span>
        </div>
        <button
          onClick={doLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-ink-foreground/70 hover:bg-ink-foreground/10 hover:text-ink-foreground"
        >
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 bg-ink lg:block">{nav}</aside>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/90 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
        <button
          className="btn btn-ghost btn-sm"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            aria-label="Close menu"
            className="absolute inset-0 bg-ink/40"
            onClick={() => setOpen(false)}
          />
          <aside className="animate-in slide-in-from-left absolute inset-y-0 left-0 w-72 bg-ink">
            {nav}
          </aside>
        </div>
      )}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-10">{children}</main>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
