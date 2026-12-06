import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Inbox } from "lucide-react";
import type { SourceId } from "@/lib/corma/types";

export function PageHeader({ title, description, crumbs, actions }: { title: string; description?: string; crumbs?: string[]; actions?: ReactNode }) {
  return (
    <div className="sticky top-0 z-20 border-b bg-background/90 px-8 py-5 backdrop-blur">
      {crumbs && (
        <div className="mb-1 flex items-center gap-1 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">Acme Technologies</Link>
          {crumbs.map((c) => (<span key={c} className="flex items-center gap-1"><ChevronRight className="h-3 w-3" />{c}</span>))}
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export const Page = ({ children }: { children: ReactNode }) => <div className="space-y-6 px-8 py-6">{children}</div>;

type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "primary";
const tones: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground border-border",
  success: "bg-success/10 text-success border-success/20",
  warning: "bg-warning/15 text-warning-foreground border-warning/30",
  danger: "bg-destructive/10 text-destructive border-destructive/20",
  info: "bg-info/10 text-info border-info/20",
  primary: "bg-accent text-accent-foreground border-primary/20",
};
export function StatusBadge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium", tones[tone], className)}>{children}</span>;
}

export function SourceLogo({ id, className }: { id: SourceId; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold", id === "workday" ? "bg-warning/20 text-warning-foreground" : "bg-info/15 text-info", className)}>
      {id === "workday" ? "WD" : "G"}
    </span>
  );
}

export function KpiCard({ label, value, hint, tone = "neutral", onClick }: { label: string; value: ReactNode; hint?: string; tone?: Tone; onClick?: () => void }) {
  const accent = { neutral: "bg-border", success: "bg-success", warning: "bg-warning", danger: "bg-destructive", info: "bg-info", primary: "bg-primary" }[tone];
  return (
    <button type="button" onClick={onClick} disabled={!onClick} className="group relative overflow-hidden rounded-lg border bg-card p-4 text-left transition enabled:hover:border-primary/40 enabled:hover:shadow-sm">
      <span className={cn("absolute inset-x-0 top-0 h-0.5", accent)} />
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-2 text-3xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </button>
  );
}

export function Panel({ title, description, actions, children, className }: { title?: ReactNode; description?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border bg-card", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">{title}</h2>
            {description && <p className="text-xs text-muted-foreground">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <Inbox className="h-8 w-8 text-muted-foreground/60" />
      <div className="text-sm font-medium">{title}</div>
      {description && <p className="max-w-sm text-xs text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Meter({ value }: { value: number }) {
  const tone = value >= 85 ? "bg-success" : value >= 60 ? "bg-warning" : "bg-destructive";
  return <div className="h-2 w-full overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full transition-all", tone)} style={{ width: `${value}%` }} /></div>;
}

export const Th = ({ children, className }: { children?: ReactNode; className?: string }) => <th className={cn("whitespace-nowrap px-4 py-2 text-left text-xs font-medium text-muted-foreground", className)}>{children}</th>;
export const Td = ({ children, className }: { children?: ReactNode; className?: string }) => <td className={cn("px-4 py-2.5 align-middle text-sm", className)}>{children}</td>;

// A fixed locale and timezone keep server-rendered and browser timestamps identical.
export const fmtTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" }) : "Never");
export const Empty = () => <span className="italic text-muted-foreground">empty</span>;
export const Val = ({ v }: { v?: string | undefined }) => (v ? <span>{v}</span> : <Empty />);
