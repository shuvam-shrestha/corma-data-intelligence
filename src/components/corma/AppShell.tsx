import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Activity, ArrowRightLeft, CheckCheck, Gauge, Layers, ListOrdered, Plug, RotateCcw } from "lucide-react";
import { useCorma } from "@/lib/corma/store";
import { metrics, pendingChanges } from "@/lib/corma/engine";
import { cn } from "@/lib/utils";
import { EmployeeSheet } from "./EmployeeSheet";
import { toast } from "sonner";

export function AppShell({ children }: { children: ReactNode }) {
  const { state, actions } = useCorma();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const m = metrics(state);
  const connected = Object.values(state.sources).filter((s) => s.connected).length;
  const reconcileOpen = state.groups.filter((g) => g.status === "suggested").length;
  const nav = [
    { to: "/", label: "Overview", icon: Gauge },
    { to: "/sources", label: "Connected Sources", icon: Plug, badge: connected < 2 ? `${connected}/2` : undefined },
    { to: "/mapping", label: "Field Mapping", icon: ArrowRightLeft, badge: m.unmapped || undefined, dot: !!state.mappingDraft },
    { to: "/reconciliation", label: "Value Reconciliation", icon: Layers, badge: reconcileOpen || undefined },
    { to: "/priority", label: "Source Priority", icon: ListOrdered, badge: m.conflicts || undefined },
    { to: "/review", label: "Review & Apply", icon: CheckCheck, badge: pendingChanges(state).length || undefined },
    { to: "/monitoring", label: "Monitoring & History", icon: Activity, badge: m.newValues || undefined, alert: m.newValues > 0 },
  ] as const;

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <div className="flex items-center gap-2 px-5 py-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground">C</div>
          <div>
            <div className="text-sm font-semibold text-sidebar-accent-foreground">Corma</div>
            <div className="text-[11px] text-sidebar-foreground/70">Data Intelligence</div>
          </div>
        </div>
        <div className="mx-3 mb-3 rounded-md border border-sidebar-border px-3 py-2">
          <div className="text-[10px] uppercase tracking-wide text-sidebar-foreground/60">Company</div>
          <div className="text-sm font-medium text-sidebar-accent-foreground">Acme Technologies</div>
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          {nav.map((n) => {
            const activeItem = n.to === "/" ? path === "/" : path.startsWith(n.to);
            const Icon = n.icon;
            return (
              <Link key={n.to} to={n.to} className={cn("flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition", activeItem ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground")}>
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">{n.label}</span>
                {"dot" in n && n.dot && <span title="Unsaved changes" className="h-2 w-2 rounded-full bg-warning" />}
                {"badge" in n && n.badge !== undefined && (
                  <span className={cn("rounded-full px-1.5 text-[11px] font-medium tabular-nums", "alert" in n && n.alert ? "bg-destructive text-destructive-foreground" : "bg-sidebar-border text-sidebar-accent-foreground")}>{n.badge}</span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-sidebar-border p-3">
          <button
            type="button"
            onClick={() => { if (window.confirm("Reset all demo data to its initial state?")) { actions.reset(); toast.success("Demo data reset"); } }}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs hover:bg-sidebar-accent/60"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset demo data
          </button>
          <div className="mt-2 flex items-center gap-2 px-3 text-xs">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-sidebar-primary text-[10px] font-semibold text-sidebar-primary-foreground">JR</div>
            <div className="leading-tight"><div className="text-sidebar-accent-foreground">Jordan Reyes</div><div className="text-[10px] opacity-70">IT Administrator</div></div>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="flex gap-1 overflow-x-auto border-b bg-sidebar px-3 py-2 md:hidden">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} className="whitespace-nowrap rounded px-2 py-1 text-xs text-sidebar-foreground" activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground" }} activeOptions={{ exact: n.to === "/" }}>{n.label}</Link>
          ))}
        </div>
        <main>{children}</main>
      </div>
      <EmployeeSheet />
    </div>
  );
}
