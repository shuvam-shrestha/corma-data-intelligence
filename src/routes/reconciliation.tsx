import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useCorma } from "@/lib/corma/store";
import { SOURCE_NAME, attrLabel, incomingValues } from "@/lib/corma/engine";
import { EmptyState, Page, PageHeader, Panel, StatusBadge, Td, Th } from "@/components/corma/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Check, X } from "lucide-react";

export const Route = createFileRoute("/reconciliation")({
  head: () => ({ meta: [
    { title: "Value Reconciliation — Corma Data Intelligence" },
    { name: "description", content: "Standardise department and location values." },
    { property: "og:title", content: "Value Reconciliation — Corma Data Intelligence" },
    { property: "og:description", content: "Standardise department and location values." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Screen,
});

function Screen() {
  const { state, actions } = useCorma();
  const [attribute, setAttribute] = useState("department");
  const [standard, setStandard] = useState("");
  const groups = state.groups.filter((g) => g.attribute === attribute);
  const incoming = incomingValues(state, attribute);
  const groupOf = (v: string) => groups.find((g) => g.status !== "rejected" && g.values.some((x) => x.toLowerCase() === v.toLowerCase()));

  const addTo = (value: string, gid: string) => {
    const target = state.groups.find((g) => g.id === gid);
    if (!target) return;
    for (const g of groups) if (g.id !== gid && g.values.includes(value)) actions.upsertGroup({ ...g, values: g.values.filter((x) => x !== value) });
    actions.upsertGroup({ ...target, values: [...target.values, value] }, `Value group updated: “${value}” added to ${target.standard}.`);
  };
  const create = () => {
    if (!standard.trim()) return;
    actions.upsertGroup({ ...actions.newGroup(attribute, standard.trim(), [standard.trim()]), status: "approved" }, `Value group created: ${standard.trim()} (${attribute}).`);
    setStandard("");
  };

  if (!state.groups.length) return (
    <>
      <PageHeader title="Value Reconciliation" crumbs={["Value Reconciliation"]} />
      <Page><Panel><EmptyState title="Nothing to reconcile yet" description="Save a department mapping first — Corma will then suggest value groups." action={<Button asChild><Link to="/mapping">Go to Field Mapping</Link></Button>} /></Panel></Page>
    </>
  );

  return (
    <>
      <PageHeader title="Value Reconciliation" crumbs={["Value Reconciliation"]} description="Group different spellings into one standard value. Approved groups apply to every future sync." />
      <Page>
        <Tabs value={attribute} onValueChange={setAttribute}>
          <TabsList><TabsTrigger value="department">Department</TabsTrigger><TabsTrigger value="location">Location</TabsTrigger></TabsList>
        </Tabs>
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Value groups" description="Suggested by Corma — approve, edit or reject">
            <div className="space-y-3 p-4">
              {groups.length === 0 && <p className="text-sm text-muted-foreground">No groups for {attrLabel(state, attribute)} yet.</p>}
              {groups.map((g) => (
                <div key={g.id} className="rounded-md border p-3">
                  <div className="flex items-center gap-2">
                    <Input aria-label="Standard value" value={g.standard} onChange={(e) => actions.upsertGroup({ ...g, standard: e.target.value })} className="h-8 max-w-56 font-medium" />
                    <StatusBadge tone={g.status === "approved" ? "success" : g.status === "rejected" ? "danger" : "warning"}>{g.status}</StatusBadge>
                    <div className="ml-auto flex gap-1">
                      {g.status !== "approved" && <Button size="sm" variant="outline" onClick={() => { actions.upsertGroup({ ...g, status: "approved" }, `Value group approved: ${g.values.join(", ")} → ${g.standard}.`); toast.success(`${g.standard} approved`); }}><Check className="h-3.5 w-3.5" />Approve</Button>}
                      {g.status !== "rejected" && <Button size="sm" variant="ghost" onClick={() => actions.upsertGroup({ ...g, status: "rejected" }, `Value group rejected: ${g.standard}.`)}><X className="h-3.5 w-3.5" />Reject</Button>}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {g.values.map((v) => (
                      <span key={v} className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-xs">{v}
                        {v !== g.standard && <button aria-label={`Remove ${v}`} onClick={() => actions.upsertGroup({ ...g, values: g.values.filter((x) => x !== v) })}><X className="h-3 w-3" /></button>}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{g.explanation}</p>
                </div>
              ))}
              <div className="flex gap-2 pt-2">
                <Input placeholder="New standard value" value={standard} onChange={(e) => setStandard(e.target.value)} className="h-9" />
                <Button variant="outline" onClick={create}>Add group</Button>
              </div>
            </div>
          </Panel>
          <Panel title="Incoming values" description="Distinct values received from connected sources">
            <table className="w-full">
              <thead><tr className="border-b"><Th>Value</Th><Th>Sources</Th><Th>Employees</Th><Th>Standardised as</Th></tr></thead>
              <tbody>
                {incoming.map((iv) => {
                  const g = groupOf(iv.value);
                  return (
                    <tr key={iv.value} className="border-b last:border-0">
                      <Td className="font-medium">{iv.value}</Td>
                      <Td className="text-xs text-muted-foreground">{[...iv.sources].map((s) => SOURCE_NAME[s]).join(", ")}</Td>
                      <Td className="tabular-nums">{iv.employees.size}</Td>
                      <Td>
                        <Select value={g?.id ?? ""} onValueChange={(id) => addTo(iv.value, id)}>
                          <SelectTrigger className="h-8 w-44"><SelectValue placeholder="Not grouped" /></SelectTrigger>
                          <SelectContent>{groups.filter((x) => x.status !== "rejected").map((x) => <SelectItem key={x.id} value={x.id}>{x.standard}</SelectItem>)}</SelectContent>
                        </Select>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Panel>
        </div>
      </Page>
    </>
  );
}
