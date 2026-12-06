import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, ArrowRight, Check, CheckCircle2, Circle, Info, Lock, ShieldCheck, X } from "lucide-react";
import { useCorma } from "@/lib/corma/store";
import { SOURCE_NAME, attrLabel, pendingChanges, validationChecks, type Resolution } from "@/lib/corma/engine";
import { Empty, EmptyState, KpiCard, Page, PageHeader, Panel, SourceLogo, StatusBadge, Td, Th, Val } from "@/components/corma/ui";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/review")({
  head: () => ({
    meta: [
      { title: "Review & Apply — Corma Data Intelligence" },
      { name: "description", content: "Preview employee profile changes, resolve overwrite risks and apply the configuration safely." },
      { property: "og:title", content: "Review & Apply — Corma Data Intelligence" },
      { property: "og:description", content: "Preview employee profile changes, resolve overwrite risks and apply the configuration safely." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Screen,
});

const checkTone = { pass: "success", info: "info", warning: "warning", error: "danger" } as const;

function Screen() {
  const { state, actions, openEmployee } = useCorma();
  const changes = pendingChanges(state);
  const checks = validationChecks(state);
  const overwrites = changes.filter((c) => c.overwrite);
  const errors = checks.filter((c) => c.level === "error");
  const [query, setQuery] = useState("");
  const [attribute, setAttribute] = useState("all");
  const [risk, setRisk] = useState("all");
  const [reviewed, setReviewed] = useState(false);
  const [result, setResult] = useState<{ values: number; employees: number } | null>(null);

  const employeeDecision = (c: Resolution) => state.decisions[`${c.empId}:*`];
  const decisionFor = (c: Resolution) => employeeDecision(c) ?? state.decisions[`${c.empId}:${c.attribute}`];
  const unresolved = overwrites.filter((c) => !decisionFor(c)).length;
  const included = changes.filter((c) => employeeDecision(c) !== "exclude" && (!c.overwrite || decisionFor(c) === "apply"));
  const protectedCount = overwrites.filter((c) => decisionFor(c) === "keep").length;
  const employees = new Set(changes.map((c) => c.empId)).size;
  const attributes = [...new Set(changes.map((c) => c.attribute))];
  const shown = changes.filter((c) => {
    const name = state.profiles[c.empId]?.values["full_name"] ?? "";
    const matchesQuery = !query || `${name} ${c.empId} ${c.current} ${c.value}`.toLowerCase().includes(query.toLowerCase());
    return matchesQuery && (attribute === "all" || c.attribute === attribute) && (risk === "all" || (risk === "overwrite" ? c.overwrite : !c.overwrite));
  });

  const apply = () => {
    const affected = new Set(included.map((c) => c.empId)).size;
    actions.applyChanges();
    setResult({ values: included.length, employees: affected });
    setReviewed(false);
    toast.success(`${included.length} profile value${included.length === 1 ? "" : "s"} updated`);
  };

  return (
    <>
      <PageHeader
        title="Review & Apply"
        crumbs={["Review & Apply"]}
        description="Inspect every proposed profile update before it is saved. Manually maintained values need an explicit decision."
        actions={<Button variant="outline" asChild><Link to="/priority">Review source priority</Link></Button>}
      />
      <Page>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiCard label="Pending changes" value={changes.length} hint="Before-and-after values below" />
          <KpiCard label="Employees affected" value={employees} hint="Across the Acme dataset" />
          <KpiCard label="Overwrite risks" value={overwrites.length} tone={unresolved ? "danger" : overwrites.length ? "warning" : "success"} hint={unresolved ? `${unresolved} decision needed` : `${protectedCount} protected`} />
          <KpiCard label="Blocking checks" value={errors.length} tone={errors.length ? "danger" : "success"} hint={errors.length ? "Resolve before applying" : "Ready for confirmation"} />
        </div>

        {result && (
          <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success/10 p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            <div className="text-sm"><div className="font-semibold">Configuration applied successfully</div><div className="mt-0.5 text-muted-foreground">{result.values} value{result.values === 1 ? "" : "s"} updated across {result.employees} employee profile{result.employees === 1 ? "" : "s"}. The dashboard now reflects the saved profiles.</div></div>
          </div>
        )}

        <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
          <Panel title={`Validation results (${checks.length})`} description="Generated from the current mappings, source records and profile data">
            <ul className="divide-y">
              {checks.map((check) => (
                <li key={check.id} className="flex items-start gap-3 px-4 py-3">
                  {check.level === "pass" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> : check.level === "info" ? <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" /> : <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${check.level === "error" ? "text-destructive" : "text-warning"}`} />}
                  <div className="min-w-0 flex-1"><div className="text-sm font-medium">{check.label}</div><p className="mt-0.5 break-words text-xs text-muted-foreground">{check.detail}</p></div>
                  <StatusBadge tone={checkTone[check.level]}>{check.level}</StatusBadge>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Apply configuration" description="Nothing is written until you confirm">
            <div className="space-y-4 p-4">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Values to update</dt><dd className="font-medium tabular-nums">{included.length}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Employees included</dt><dd className="font-medium tabular-nums">{new Set(included.map((c) => c.empId)).size}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Manual values protected</dt><dd className="font-medium tabular-nums">{protectedCount}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Excluded employees</dt><dd className="font-medium tabular-nums">{new Set(changes.filter((c) => employeeDecision(c) === "exclude").map((c) => c.empId)).size}</dd></div>
              </dl>
              {unresolved > 0 && <div className="flex gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"><Lock className="mt-0.5 h-4 w-4 shrink-0" />Choose Apply, Keep or Exclude for every overwrite risk.</div>}
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <Checkbox checked={reviewed} onCheckedChange={(v) => setReviewed(v === true)} disabled={!changes.length} className="mt-0.5" />
                <span>I reviewed the affected employees, validation results and overwrite decisions.</span>
              </label>
              <AlertDialog>
                <AlertDialogTrigger asChild><Button className="w-full" disabled={!changes.length || !reviewed || errors.length > 0}><ShieldCheck className="h-4 w-4" />Review confirmation</Button></AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader><AlertDialogTitle>Apply {included.length} profile value{included.length === 1 ? "" : "s"}?</AlertDialogTitle><AlertDialogDescription>This updates the shared Corma employee dataset. Excluded employees and manually protected values will not be overwritten.</AlertDialogDescription></AlertDialogHeader>
                  <div className="rounded-md bg-muted p-3 text-sm"><strong>{included.length}</strong> value{included.length === 1 ? "" : "s"} across <strong>{new Set(included.map((c) => c.empId)).size}</strong> employee{new Set(included.map((c) => c.empId)).size === 1 ? "" : "s"} will change.</div>
                  <AlertDialogFooter><AlertDialogCancel>Go back</AlertDialogCancel><AlertDialogAction onClick={apply}>Confirm and apply</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              {errors.length > 0 && <p className="text-xs text-muted-foreground">Application is blocked while validation errors or overwrite decisions remain.</p>}
            </div>
          </Panel>
        </div>

        <Panel
          title={`Employee impact (${shown.length} of ${changes.length})`}
          description="Select an employee name to inspect every attribute"
          actions={<div className="flex flex-wrap gap-2">
            <Input aria-label="Search affected employees" placeholder="Search employees" value={query} onChange={(e) => setQuery(e.target.value)} className="h-8 w-44" />
            <Select value={attribute} onValueChange={setAttribute}><SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All attributes</SelectItem>{attributes.map((a) => <SelectItem key={a} value={a}>{attrLabel(state, a)}</SelectItem>)}</SelectContent></Select>
            <Select value={risk} onValueChange={setRisk}><SelectTrigger className="h-8 w-36"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All changes</SelectItem><SelectItem value="overwrite">Overwrite risks</SelectItem><SelectItem value="standard">Standard updates</SelectItem></SelectContent></Select>
          </div>}
        >
          {!changes.length ? <EmptyState title="No pending changes" description="Employee profiles match the current configuration. Connect or sync a source to generate new changes." action={<Button asChild><Link to="/sources">Go to Connected Sources</Link></Button>} /> : !shown.length ? <EmptyState title="No matching changes" description="Clear the search or choose different filters." /> : (
            <div className="max-h-[640px] overflow-auto">
              <table className="w-full">
                <thead className="sticky top-0 z-10 bg-card"><tr className="border-b"><Th>Employee</Th><Th>Attribute</Th><Th>Current Corma value</Th><Th>Proposed value</Th><Th>Source comparison</Th><Th>Decision</Th><Th /></tr></thead>
                <tbody>
                  {shown.map((c) => {
                    const key = `${c.empId}:${c.attribute}`;
                    const decision = decisionFor(c);
                    const excluded = employeeDecision(c) === "exclude";
                    return (
                      <tr key={key} className="border-b align-top last:border-0">
                        <Td><button className="text-left font-medium text-primary hover:underline" onClick={() => openEmployee(c.empId)}>{state.profiles[c.empId]?.values["full_name"]}<span className="block text-xs font-normal text-muted-foreground">{c.empId}</span></button></Td>
                        <Td><div className="font-medium">{attrLabel(state, c.attribute)}</div>{state.profiles[c.empId]?.manual.includes(c.attribute) && <StatusBadge tone="info" className="mt-1"><Lock className="h-3 w-3" />Manual</StatusBadge>}</Td>
                        <Td><Val v={c.current} /></Td>
                        <Td><div className="flex items-center gap-1 font-medium">{excluded ? <Val v={c.current} /> : decision === "keep" ? <Val v={c.current} /> : <Val v={c.value} />}{c.overwrite && !decision && <AlertTriangle className="h-4 w-4 text-destructive" />}</div><p className="mt-1 max-w-64 text-xs text-muted-foreground">{c.reason}</p></Td>
                        <Td><div className="space-y-1 text-xs">{(["workday", "google"] as const).map((sid) => <div key={sid} className="flex items-center gap-1.5"><SourceLogo id={sid} className="h-5 w-5" /><span className={c.source === sid ? "font-medium text-foreground" : "text-muted-foreground"}>{c.sources[sid].value === undefined ? "not mapped" : c.sources[sid].raw ? c.sources[sid].raw : <Empty />}</span></div>)}</div>{c.source && c.source !== "existing" && <div className="mt-1 text-[11px] text-muted-foreground">Selected: {SOURCE_NAME[c.source]}</div>}</Td>
                        <Td>{excluded ? <StatusBadge>Employee excluded</StatusBadge> : c.overwrite ? decision === "apply" ? <StatusBadge tone="danger">Will overwrite</StatusBadge> : decision === "keep" ? <StatusBadge tone="success">Existing protected</StatusBadge> : <StatusBadge tone="danger">Decision needed</StatusBadge> : <StatusBadge tone="warning">Ready to update</StatusBadge>}</Td>
                        <Td className="min-w-64">
                          {excluded ? <Button size="sm" variant="outline" onClick={() => actions.setDecision(`${c.empId}:*`, null)}>Include employee</Button> : (
                            <div className="flex flex-wrap gap-1.5">
                              {c.overwrite && <><Button size="sm" variant={decision === "apply" ? "default" : "outline"} onClick={() => actions.setDecision(key, decision === "apply" ? null : "apply")}><Check className="h-3.5 w-3.5" />{decision === "apply" ? "Applied choice" : "Apply"}</Button><Button size="sm" variant={decision === "keep" ? "default" : "outline"} onClick={() => actions.setDecision(key, decision === "keep" ? null : "keep")}><Lock className="h-3.5 w-3.5" />{decision === "keep" ? "Kept" : "Keep existing"}</Button></>}
                              <Button size="sm" variant="ghost" onClick={() => actions.setDecision(`${c.empId}:*`, "exclude")}><X className="h-3.5 w-3.5" />Exclude employee</Button>
                            </div>
                          )}
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        {changes.length > 0 && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Circle className="h-3 w-3" />Configuration changes stay here until you apply them; no source data is modified.<ArrowRight className="h-3 w-3" />Employee exclusions apply to this application only.</div>}
      </Page>
    </>
  );
}
