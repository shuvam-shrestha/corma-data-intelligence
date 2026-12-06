import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useCorma } from "@/lib/corma/store";
import { SOURCE_IDS, SOURCE_NAME, allAttributes, attrLabel, transformationFor, validateMappings } from "@/lib/corma/engine";
import { EmptyState, Page, PageHeader, Panel, SourceLogo, StatusBadge, Td, Th } from "@/components/corma/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { FieldMapping, MappingStatus } from "@/lib/corma/types";
import { AlertTriangle, Check, X } from "lucide-react";

export const Route = createFileRoute("/mapping")({
  head: () => ({ meta: [
    { title: "Field Mapping — Corma Data Intelligence" },
    { name: "description", content: "Map source fields to Corma attributes." },
    { property: "og:title", content: "Field Mapping — Corma Data Intelligence" },
    { property: "og:description", content: "Map source fields to Corma attributes." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Screen,
});

const statusTone: Record<MappingStatus, "neutral" | "success" | "danger" | "primary" | "warning"> = { suggested: "warning", accepted: "success", rejected: "danger", custom: "primary", ignored: "neutral" };
const confTone = { high: "success", medium: "warning", low: "danger", none: "neutral" } as const;

function Screen() {
  const { state, actions } = useCorma();
  const draft = state.mappingDraft ?? state.mappings;
  const [newAttr, setNewAttr] = useState("");
  const attrs = allAttributes(state).filter((a) => !a.derived);
  const issues = validateMappings(state, draft);
  const errors = issues.filter((i) => i.level === "error");
  const dirty = !!state.mappingDraft;

  const edit = (id: string, patch: Partial<FieldMapping>) => actions.setDraft(draft.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const setDest = (m: FieldMapping, dest: string) => {
    if (dest === "__ignore") return edit(m.id, { destination: null, status: "ignored" });
    const f = state.sources[m.sourceId].fields.find((x) => x.name === m.sourceField);
    const a = attrs.find((x) => x.key === dest);
    const t = f && a ? transformationFor(f.type, a.type) : undefined;
    const sug = f?.suggested === dest;
    actions.setDraft(draft.map((x) => (x.id === m.id ? { ...x, destination: dest, status: sug ? "accepted" : "custom", ...(t ? { transformation: t } : {}) } : x)));
  };
  const acceptAll = () => actions.setDraft(draft.map((m) => (m.status === "suggested" ? (m.destination ? { ...m, status: "accepted" as const } : m) : m)));
  const save = () => {
    const n = draft.filter((m) => m.status !== "suggested").length;
    actions.saveDraft(`${n} field mapping decision(s) saved.`);
    toast.success("Mappings saved");
  };
  const createAttr = () => { if (!newAttr.trim()) return; actions.addCustomAttribute(newAttr.trim()); toast.success(`Attribute “${newAttr.trim()}” created`); setNewAttr(""); };

  if (!state.mappings.length) return (
    <>
      <PageHeader title="Field Mapping" crumbs={["Field Mapping"]} />
      <Page><Panel><EmptyState title="No sources connected" description="Connect a source to get suggested mappings." action={<Button asChild><Link to="/sources">Go to Connected Sources</Link></Button>} /></Panel></Page>
    </>
  );

  return (
    <>
      <PageHeader title="Field Mapping" crumbs={["Field Mapping"]} description="Decide which Corma attribute each source field fills. Nothing changes until you save."
        actions={<>
          <Button variant="outline" onClick={acceptAll}>Accept all suggestions</Button>
          {dirty && <Button variant="ghost" onClick={() => actions.setDraft(null)}>Discard</Button>}
          <Button disabled={!dirty || errors.length > 0} onClick={save}>Save mappings</Button>
        </>} />
      <Page>
        {errors.length > 0 && (
          <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><div>{errors.length} problem(s) must be fixed before saving: {[...new Set(errors.map((e) => e.message))].join(" ")}</div>
          </div>
        )}
        {SOURCE_IDS.filter((sid) => state.sources[sid].connected).map((sid) => (
          <Panel key={sid} title={<span className="flex items-center gap-2"><SourceLogo id={sid} />{SOURCE_NAME[sid]}</span>}>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr className="border-b"><Th>Source field</Th><Th>Sample</Th><Th>Corma attribute</Th><Th>Confidence</Th><Th>Transformation</Th><Th>Status</Th><Th /></tr></thead>
                <tbody>
                  {draft.filter((m) => m.sourceId === sid).map((m) => {
                    const f = state.sources[sid].fields.find((x) => x.name === m.sourceField);
                    const err = issues.find((i) => i.mappingId === m.id);
                    return (
                      <tr key={m.id} className="border-b last:border-0">
                        <Td><code className="text-xs">{m.sourceField}</code><div className="text-[11px] text-muted-foreground">{f?.type}</div></Td>
                        <Td className="max-w-40 truncate text-xs text-muted-foreground">{state.records[sid][0]?.[m.sourceField] || "—"}</Td>
                        <Td>
                          <Select value={m.status === "ignored" ? "__ignore" : m.destination ?? ""} onValueChange={(v) => setDest(m, v)}>
                            <SelectTrigger className={`h-8 w-48 ${err ? "border-destructive" : ""}`}><SelectValue placeholder="Choose attribute" /></SelectTrigger>
                            <SelectContent>
                              {attrs.map((a) => <SelectItem key={a.key} value={a.key}>{a.label}{a.custom ? " (custom)" : ""}</SelectItem>)}
                              <SelectItem value="__ignore">Don't import</SelectItem>
                            </SelectContent>
                          </Select>
                          {err && <div className="mt-1 text-[11px] text-destructive">{err.message}</div>}
                        </Td>
                        <Td>{f && <StatusBadge tone={confTone[f.confidence]}>{f.confidence === "none" ? "No match" : f.confidence}</StatusBadge>}</Td>
                        <Td className="text-xs text-muted-foreground">{m.destination ? m.transformation ?? "—" : "—"}</Td>
                        <Td><StatusBadge tone={statusTone[m.status]}>{m.status}</StatusBadge></Td>
                        <Td className="whitespace-nowrap text-right">
                          {m.status === "suggested" && m.destination && <>
                            <Button size="icon" variant="ghost" aria-label={`Accept ${m.sourceField}`} onClick={() => edit(m.id, { status: "accepted" })}><Check className="h-4 w-4 text-success" /></Button>
                            <Button size="icon" variant="ghost" aria-label={`Reject ${m.sourceField}`} onClick={() => edit(m.id, { status: "rejected", destination: null })}><X className="h-4 w-4 text-destructive" /></Button>
                          </>}
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        ))}
        <Panel title="Custom attributes" description="Need a field Corma doesn't have, like cost center? Create it, then map a field to it.">
          <div className="flex flex-wrap items-center gap-2 p-4">
            <Input placeholder="e.g. Cost center" value={newAttr} onChange={(e) => setNewAttr(e.target.value)} className="h-9 w-60" onKeyDown={(e) => e.key === "Enter" && createAttr()} />
            <Button variant="outline" onClick={createAttr}>Create attribute</Button>
            {state.customAttributes.map((a) => <StatusBadge key={a.key} tone="primary">{attrLabel(state, a.key)}</StatusBadge>)}
          </div>
        </Panel>
      </Page>
    </>
  );
}
