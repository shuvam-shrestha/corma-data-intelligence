import { SOURCE_IDS, SOURCE_NAME, attrLabel, conflicts, incomingValues, pendingChanges, standardValues, unmappedFields } from "./engine";
import type { AppState } from "./types";

export interface Issue {
  id: string;
  employee: string | null;
  attribute: string;
  source: string;
  current: string;
  incoming: string;
  type: "Source not connected" | "Unmapped field" | "Unstandardised value" | "Source conflict" | "Overwrite risk" | "New value" | "Missing value" | "Pending update";
  severity: "high" | "medium" | "low";
  action: string;
  to: "/sources" | "/mapping" | "/reconciliation" | "/priority" | "/review" | "/monitoring" | null;
}

export function deriveIssues(s: AppState): Issue[] {
  const out: Issue[] = [];
  for (const sid of SOURCE_IDS) if (!s.sources[sid].connected)
    out.push({ id: `nc-${sid}`, employee: null, attribute: "—", source: SOURCE_NAME[sid], current: "—", incoming: "—", type: "Source not connected", severity: "high", action: "Connect source", to: "/sources" });
  for (const a of s.alerts.filter((x) => x.status === "open"))
    out.push({ id: `nv-${a.id}`, employee: null, attribute: attrLabel(s, a.attribute), source: SOURCE_NAME[a.sourceId], current: "—", incoming: a.value, type: "New value", severity: "high", action: "Review exception", to: "/monitoring" });
  for (const m of unmappedFields(s))
    out.push({ id: `um-${m.id}`, employee: null, attribute: m.destination ? attrLabel(s, m.destination) : "—", source: SOURCE_NAME[m.sourceId], current: "—", incoming: m.sourceField, type: "Unmapped field", severity: m.destination ? "medium" : "low", action: m.destination ? "Review suggestion" : "Decide mapping", to: "/mapping" });
  const pending = pendingChanges(s);
  for (const p of pending.filter((x) => x.overwrite))
    out.push({ id: `ow-${p.empId}-${p.attribute}`, employee: p.empId, attribute: attrLabel(s, p.attribute), source: p.source && p.source !== "existing" ? SOURCE_NAME[p.source] : "—", current: p.current, incoming: p.value, type: "Overwrite risk", severity: "high", action: "Review overwrite", to: "/review" });
  for (const attribute of ["department", "location"]) {
    const std = new Set(standardValues(s, attribute).map((v) => v.toLowerCase()));
    const grouped = new Set(s.groups.filter((g) => g.attribute === attribute && g.status === "approved").flatMap((g) => g.values.map((v) => v.toLowerCase())));
    for (const iv of incomingValues(s, attribute)) if (!grouped.has(iv.value.toLowerCase()) && !std.has(iv.value.toLowerCase()) && !s.alerts.some((a) => a.value === iv.value && a.status !== "open"))
      out.push({ id: `us-${attribute}-${iv.value}`, employee: null, attribute: attrLabel(s, attribute), source: [...iv.sources].map((x) => SOURCE_NAME[x]).join(", "), current: "—", incoming: `${iv.value} (${iv.employees.size})`, type: "Unstandardised value", severity: "medium", action: "Reconcile values", to: "/reconciliation" });
  }
  for (const c of conflicts(s))
    out.push({ id: `cf-${c.empId}-${c.attribute}`, employee: c.empId, attribute: attrLabel(s, c.attribute), source: "Workday vs Google", current: s.profiles[c.empId].values[c.attribute] ?? "", incoming: `${c.workday} / ${c.google}`, type: "Source conflict", severity: "medium", action: "Check priority", to: "/priority" });
  for (const p of pending.filter((x) => !x.overwrite))
    out.push({ id: `pu-${p.empId}-${p.attribute}`, employee: p.empId, attribute: attrLabel(s, p.attribute), source: p.source && p.source !== "existing" ? SOURCE_NAME[p.source] : "—", current: p.current, incoming: p.value, type: "Pending update", severity: "low", action: "Review & apply", to: "/review" });
  for (const id of Object.keys(s.profiles).sort()) for (const a of ["manager", "department", "location"])
    if (!s.profiles[id].values[a] && !pending.some((p) => p.empId === id && p.attribute === a))
      out.push({ id: `mv-${id}-${a}`, employee: id, attribute: attrLabel(s, a), source: "Corma", current: "", incoming: "—", type: "Missing value", severity: "low", action: "Open profile", to: null });
  return out;
}
