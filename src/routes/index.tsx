import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useCorma } from "@/lib/corma/store";
import { QUALITY_ATTRS, attrLabel, metrics } from "@/lib/corma/engine";
import { deriveIssues, type Issue } from "@/lib/corma/issues";
import { EmptyState, KpiCard, Meter, Page, PageHeader, Panel, StatusBadge, Td, Th, Val, fmtTime } from "@/components/corma/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Overview — Corma Data Intelligence" },
    { name: "description", content: "Employee data health for Acme Technologies." },
    { property: "og:title", content: "Overview — Corma Data Intelligence" },
    { property: "og:description", content: "Employee data health for Acme Technologies." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Overview,
});

const sevTone = { high: "danger", medium: "warning", low: "neutral" } as const;

function Overview() {
  const { state, openEmployee } = useCorma();
  const navigate = useNavigate();
  const m = metrics(state);
  const issues = deriveIssues(state);
  const [type, setType] = useState("all");
  const [q, setQ] = useState("");
  const shown = issues.filter((i) => (type === "all" || i.type === type) && (!q || JSON.stringify(i).toLowerCase().includes(q.toLowerCase())));
  const open = (i: Issue) => (i.to ? navigate({ to: i.to }) : i.employee && openEmployee(i.employee));
  const name = (id: string | null) => (id ? state.profiles[id]?.values.full_name : null);

  const connected = Object.values(state.sources).every((s) => s.connected);
  const steps = [
    { done: connected, label: "Connect Workday and Google Workspace", to: "/sources" as const },
    { done: state.mappings.length > 0 && state.mappings.every((x) => x.status !== "suggested"), label: "Review field mappings", to: "/mapping" as const },
    { done: state.groups.some((g) => g.status === "approved"), label: "Approve value groups", to: "/reconciliation" as const },
    { done: state.history.some((h) => h.action === "Source priority changed"), label: "Confirm source priority", to: "/priority" as const },
    { done: state.history.some((h) => h.action === "Configuration applied"), label: "Review and apply changes", to: "/review" as const },
  ];

  return (
    <>
      <PageHeader title="Employee data health" description="How reliable is the employee information flowing into Corma from your connected systems." />
      <Page>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <KpiCard label="Employee profiles" value={m.total} hint="Acme Technologies" />
          <KpiCard label="Profile completeness" value={`${m.completeness}%`} tone={m.completeness >= 95 ? "success" : "warning"} hint="Core attributes filled" />
          <KpiCard label="Unmapped fields" value={m.unmapped} tone={m.unmapped ? "warning" : "success"} hint="Need a mapping decision" onClick={() => navigate({ to: "/mapping" })} />
          <KpiCard label="Data conflicts" value={m.conflicts} tone={m.conflicts ? "info" : "success"} hint="Sources disagree" onClick={() => navigate({ to: "/priority" })} />
          <KpiCard label="New values" value={m.newValues} tone={m.newValues ? "danger" : "success"} hint="Detected since setup" onClick={() => navigate({ to: "/monitoring" })} />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Panel title="Data quality by attribute" description="Filled, standardised and up to date" className="lg:col-span-2">
            <div className="grid gap-4 p-4 sm:grid-cols-2">
              {QUALITY_ATTRS.map((a) => (
                <div key={a}>
                  <div className="mb-1.5 flex justify-between text-sm"><span>{attrLabel(state, a)}</span><span className="font-medium tabular-nums">{m.quality[a]}%</span></div>
                  <Meter value={m.quality[a]} />
                </div>
              ))}
              <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2 text-sm">
                <span>Pending profile updates</span>
                <Link to="/review" className="font-medium text-primary hover:underline">{m.pending} to review</Link>
              </div>
            </div>
          </Panel>
          <Panel title="Recommended actions">
            <ol className="space-y-1 p-3">
              {steps.map((s) => (
                <li key={s.label}>
                  <Link to={s.to} className="flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted">
                    {s.done ? <CheckCircle2 className="h-4 w-4 text-success" /> : <Circle className="h-4 w-4 text-muted-foreground" />}
                    <span className={s.done ? "text-muted-foreground line-through" : ""}>{s.label}</span>
                    <ArrowRight className="ml-auto h-3.5 w-3.5 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <Panel
          title={`Issues requiring attention (${issues.length})`}
          actions={
            <div className="flex gap-2">
              <Input placeholder="Search issues" value={q} onChange={(e) => setQ(e.target.value)} className="h-8 w-48" />
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="h-8 w-48"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All issue types</SelectItem>
                  {[...new Set(issues.map((i) => i.type))].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          }
        >
          {shown.length === 0 ? <EmptyState title="No issues" description="Employee data is clean and consistent." /> : (
            <div className="max-h-[480px] overflow-auto">
              <table className="w-full">
                <thead className="sticky top-0 bg-card"><tr className="border-b"><Th>Employee</Th><Th>Attribute</Th><Th>Source</Th><Th>Current</Th><Th>Incoming</Th><Th>Issue</Th><Th>Status</Th><Th /></tr></thead>
                <tbody>
                  {shown.slice(0, 80).map((i) => (
                    <tr key={i.id} className="cursor-pointer border-b last:border-0 hover:bg-muted/50" onClick={() => open(i)}>
                      <Td>{name(i.employee) ? <span className="font-medium">{name(i.employee)} <span className="text-xs text-muted-foreground">{i.employee}</span></span> : <span className="text-muted-foreground">—</span>}</Td>
                      <Td>{i.attribute}</Td>
                      <Td className="text-muted-foreground">{i.source}</Td>
                      <Td><Val v={i.current} /></Td>
                      <Td>{i.incoming}</Td>
                      <Td><StatusBadge tone={sevTone[i.severity]}>{i.type}</StatusBadge></Td>
                      <Td><StatusBadge>Open</StatusBadge></Td>
                      <Td className="text-right"><Button size="sm" variant="ghost" className="text-primary">{i.action}<ArrowRight className="h-3.5 w-3.5" /></Button></Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel title="Recent activity" actions={<Link to="/monitoring" className="text-xs text-primary hover:underline">View all</Link>}>
          <ul className="divide-y">
            {state.history.slice(0, 5).map((h) => (
              <li key={h.id} className="flex items-start gap-3 px-4 py-2.5 text-sm">
                <span className="w-28 shrink-0 text-xs text-muted-foreground">{fmtTime(h.timestamp)}</span>
                <span className="font-medium">{h.action}</span>
                <span className="text-muted-foreground">{h.description}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </Page>
    </>
  );
}
