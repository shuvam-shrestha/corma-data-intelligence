import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Activity, AlertTriangle, ArrowRight, Check, Clock3, History, RotateCcw } from "lucide-react";
import { useCorma } from "@/lib/corma/store";
import { attrLabel, buildCtx, resolve } from "@/lib/corma/engine";
import type { Alert } from "@/lib/corma/types";
import { EmptyState, KpiCard, Page, PageHeader, Panel, SourceLogo, StatusBadge, Td, Th, Val, fmtTime } from "@/components/corma/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/monitoring")({
  head: () => ({
    meta: [
      { title: "Monitoring & History — Corma Data Intelligence" },
      { name: "description", content: "Investigate new employee-data values, resolve exceptions and review the complete configuration history." },
      { property: "og:title", content: "Monitoring & History — Corma Data Intelligence" },
      { property: "og:description", content: "Investigate new employee-data values, resolve exceptions and review the complete configuration history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Screen,
});

const statusTone = { open: "danger", deferred: "warning", resolved: "success", ignored: "neutral" } as const;
const statusLabel = { open: "Needs review", deferred: "Deferred", resolved: "Resolved", ignored: "Dismissed" } as const;

function Screen() {
  const { state } = useCorma();
  const [tab, setTab] = useState("exceptions");
  const [status, setStatus] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [historyQuery, setHistoryQuery] = useState("");
  const [historyAction, setHistoryAction] = useState("all");
  const alerts = state.alerts.filter((a) => status === "all" || a.status === status);
  const selected = state.alerts.find((a) => a.id === selectedId) ?? state.alerts.find((a) => a.status === "open") ?? state.alerts[0] ?? null;
  const history = state.history.filter((h) => (historyAction === "all" || h.action === historyAction) && (!historyQuery || `${h.action} ${h.description}`.toLowerCase().includes(historyQuery.toLowerCase())));
  const historyActions = [...new Set(state.history.map((h) => h.action))];

  return (
    <>
      <PageHeader title="Monitoring & History" crumbs={["Monitoring & History"]} description="Review newly detected values and follow every source sync, configuration change and administrator action." />
      <Page>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiCard label="Open exceptions" value={state.alerts.filter((a) => a.status === "open").length} tone={state.alerts.some((a) => a.status === "open") ? "danger" : "success"} hint="New values needing review" />
          <KpiCard label="Deferred" value={state.alerts.filter((a) => a.status === "deferred").length} tone="warning" hint="Return to these later" />
          <KpiCard label="Resolved" value={state.alerts.filter((a) => a.status === "resolved").length} tone="success" hint="Decisions recorded" />
          <KpiCard label="Source syncs" value={Object.values(state.sources).reduce((n, s) => n + s.syncCount, 0)} tone="info" hint="Simulated connections" />
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList><TabsTrigger value="exceptions"><AlertTriangle className="h-4 w-4" />Data-quality exceptions</TabsTrigger><TabsTrigger value="history"><History className="h-4 w-4" />Activity & audit trail</TabsTrigger></TabsList>
        </Tabs>

        {tab === "exceptions" ? (
          <>
            <Panel
              title={`Detected values (${alerts.length})`}
              description="A sync creates an exception when an incoming value is not in an approved reconciliation group"
              actions={<Select value={status} onValueChange={setStatus}><SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="open">Needs review</SelectItem><SelectItem value="deferred">Deferred</SelectItem><SelectItem value="resolved">Resolved</SelectItem><SelectItem value="ignored">Dismissed</SelectItem></SelectContent></Select>}
            >
              {!state.alerts.length ? <EmptyState title="No new values detected" description="After department groups are approved, sync Workday to introduce the predefined AI Research scenario." action={<Button asChild><Link to="/sources">Go to Connected Sources<ArrowRight className="h-4 w-4" /></Link></Button>} /> : !alerts.length ? <EmptyState title="No exceptions with this status" description="Choose another status to see the remaining alerts." /> : (
                <table className="w-full">
                  <thead><tr className="border-b"><Th>Detected</Th><Th>Source</Th><Th>Attribute</Th><Th>New value</Th><Th>Employees</Th><Th>Status</Th><Th>Recommended action</Th></tr></thead>
                  <tbody>{alerts.map((a) => <tr key={a.id} onClick={() => setSelectedId(a.id)} className={`cursor-pointer border-b last:border-0 hover:bg-muted/50 ${selected?.id === a.id ? "bg-accent/60" : ""}`}><Td className="whitespace-nowrap text-xs text-muted-foreground">{fmtTime(a.detectedAt)}</Td><Td><span className="flex items-center gap-2"><SourceLogo id={a.sourceId} />{state.sources[a.sourceId].name}</span></Td><Td>{attrLabel(state, a.attribute)}</Td><Td className="font-medium">{a.value}</Td><Td className="tabular-nums">{a.employeeIds.length}</Td><Td><StatusBadge tone={statusTone[a.status]}>{statusLabel[a.status]}</StatusBadge></Td><Td className="text-xs text-muted-foreground">Map or create a standard value</Td></tr>)}</tbody>
                </table>
              )}
            </Panel>
            {selected && <ExceptionDetail key={selected.id} alert={selected} />}
          </>
        ) : (
          <Panel title={`Chronological activity (${history.length})`} description="Mappings, value groups, source priority, syncs, profile updates and administrator decisions" actions={<div className="flex gap-2"><Input aria-label="Search activity" placeholder="Search activity" value={historyQuery} onChange={(e) => setHistoryQuery(e.target.value)} className="h-8 w-48" /><Select value={historyAction} onValueChange={setHistoryAction}><SelectTrigger className="h-8 w-48"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All actions</SelectItem>{historyActions.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent></Select></div>}>
            {!history.length ? <EmptyState title="No matching activity" description="Clear the search or select another action type." /> : <ol className="divide-y">{history.map((h) => <li key={h.id} className="flex items-start gap-4 px-4 py-3"><span className="w-36 shrink-0 text-xs text-muted-foreground">{fmtTime(h.timestamp)}</span><span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted"><Activity className="h-3.5 w-3.5 text-muted-foreground" /></span><div className="min-w-0 flex-1"><div className="text-sm font-medium">{h.action}</div><p className="mt-0.5 text-sm text-muted-foreground">{h.description}</p></div>{h.affected > 0 && <StatusBadge>{h.affected} affected</StatusBadge>}</li>)}</ol>}
          </Panel>
        )}
      </Page>
    </>
  );
}

function ExceptionDetail({ alert }: { alert: Alert }) {
  const { state, actions, openEmployee } = useCorma();
  const navigate = useNavigate();
  const groups = state.groups.filter((g) => g.attribute === alert.attribute && g.status !== "rejected");
  const [groupId, setGroupId] = useState("");
  const [standard, setStandard] = useState(alert.value);
  const ctx = buildCtx(state);

  const mapExisting = () => {
    const group = state.groups.find((g) => g.id === groupId);
    if (!group) return;
    actions.upsertGroup({ ...group, values: [...new Set([...group.values, alert.value])], status: "approved" }, `Value group updated: “${alert.value}” mapped to ${group.standard}.`);
    actions.resolveAlert(alert.id, "resolved", `Mapped “${alert.value}” to existing standard “${group.standard}”.`);
    toast.success(`${alert.value} mapped to ${group.standard}`);
  };
  const create = (preview: boolean) => {
    const name = standard.trim();
    if (!name) return;
    actions.upsertGroup({ ...actions.newGroup(alert.attribute, name, [alert.value]), status: "approved" }, `Value group created: “${alert.value}” standardised as ${name}.`);
    actions.resolveAlert(alert.id, "resolved", `Created new standard value “${name}”.`);
    toast.success(`New standard value “${name}” approved`);
    if (preview) navigate({ to: "/review" });
  };
  const updateStatus = (status: "resolved" | "ignored" | "deferred" | "open", resolution: string) => {
    actions.resolveAlert(alert.id, status, resolution);
    toast.success(status === "open" ? "Exception reopened" : status === "deferred" ? "Exception deferred" : status === "ignored" ? "Exception dismissed" : "Value left unmapped");
  };

  return (
    <Panel title={<span className="flex items-center gap-2">Exception review <StatusBadge tone={statusTone[alert.status]}>{statusLabel[alert.status]}</StatusBadge></span>} description={`Detected ${fmtTime(alert.detectedAt)} from ${state.sources[alert.sourceId].name}`} actions={<Button variant="outline" size="sm" asChild><Link to="/reconciliation">Open reconciliation workspace</Link></Button>}>
      <div className="grid gap-6 p-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 rounded-md bg-muted p-4 text-sm sm:grid-cols-4">
            <div><div className="text-xs text-muted-foreground">Source</div><div className="mt-1 flex items-center gap-1.5 font-medium"><SourceLogo id={alert.sourceId} />{state.sources[alert.sourceId].name}</div></div>
            <div><div className="text-xs text-muted-foreground">Attribute</div><div className="mt-1 font-medium">{attrLabel(state, alert.attribute)}</div></div>
            <div><div className="text-xs text-muted-foreground">Value</div><div className="mt-1 font-medium">{alert.value}</div></div>
            <div><div className="text-xs text-muted-foreground">Affected</div><div className="mt-1 font-medium">{alert.employeeIds.length} employees</div></div>
          </div>
          {alert.resolution && <div className="rounded-md border border-success/30 bg-success/5 p-3 text-sm"><span className="font-medium">Recorded decision: </span>{alert.resolution}</div>}
          <div>
            <h3 className="text-sm font-semibold">Affected employee preview</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">Current value and the value produced by the latest reconciliation configuration.</p>
            <div className="mt-2 overflow-hidden rounded-md border"><table className="w-full"><thead><tr className="border-b bg-muted/50"><Th>Employee</Th><Th>Current</Th><Th>Proposed</Th></tr></thead><tbody>{alert.employeeIds.map((id) => { const r = resolve(ctx, id, alert.attribute); return <tr key={id} className="border-b last:border-0"><Td><button className="font-medium text-primary hover:underline" onClick={() => openEmployee(id)}>{state.profiles[id]?.values["full_name"]}<span className="ml-1 text-xs font-normal text-muted-foreground">{id}</span></button></Td><Td><Val v={r.current} /></Td><Td className="font-medium"><Val v={r.value} /></Td></tr>; })}</tbody></table></div>
            <Button className="mt-3" variant="outline" asChild><Link to="/review">Preview and apply profile updates<ArrowRight className="h-4 w-4" /></Link></Button>
          </div>
        </div>

        <div className="space-y-4 border-t pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          {alert.status === "open" || alert.status === "deferred" ? <>
            <div><h3 className="text-sm font-semibold">Map to an existing value</h3><p className="mt-1 text-xs text-muted-foreground">Add {alert.value} to an approved standard group.</p><div className="mt-2 flex gap-2"><Select value={groupId} onValueChange={setGroupId}><SelectTrigger className="h-9"><SelectValue placeholder="Choose group" /></SelectTrigger><SelectContent>{groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.standard}</SelectItem>)}</SelectContent></Select><Button size="sm" className="h-9" disabled={!groupId} onClick={mapExisting}><Check className="h-4 w-4" />Map</Button></div></div>
            <div className="border-t pt-4"><h3 className="text-sm font-semibold">Create a new standard value</h3><p className="mt-1 text-xs text-muted-foreground">Approve a new group, then preview its employee impact.</p><Input aria-label="New standard value" value={standard} onChange={(e) => setStandard(e.target.value)} className="mt-2 h-9" /><div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={!standard.trim()} onClick={() => create(false)}>Create only</Button><Button size="sm" disabled={!standard.trim()} onClick={() => create(true)}>Create & preview</Button></div></div>
            <div className="space-y-2 border-t pt-4"><Button size="sm" variant="outline" className="w-full justify-start" onClick={() => updateStatus("resolved", `Left “${alert.value}” unmapped; the incoming value will be used as received.`)}>Leave value unmapped</Button>{alert.status !== "deferred" && <Button size="sm" variant="ghost" className="w-full justify-start" onClick={() => updateStatus("deferred", "Deferred for later administrator review.")}><Clock3 className="h-4 w-4" />Defer alert</Button>}<Button size="sm" variant="ghost" className="w-full justify-start" onClick={() => updateStatus("ignored", `Dismissed “${alert.value}”; no reconciliation change made.`)}>Dismiss alert</Button></div>
          </> : <div className="space-y-3"><p className="text-sm text-muted-foreground">This exception is closed. Reopen it if the value needs another reconciliation decision.</p><Button size="sm" variant="outline" onClick={() => updateStatus("open", "Reopened for administrator review.")}><RotateCcw className="h-4 w-4" />Reopen exception</Button></div>}
        </div>
      </div>
    </Panel>
  );
}
