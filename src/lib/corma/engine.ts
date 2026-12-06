import { CORE_ATTRIBUTES } from "./seed";
import type { AppState, Attribute, AttrType, FieldMapping, FieldType, RawRecord, SourceId } from "./types";

export const SOURCE_IDS: SourceId[] = ["workday", "google"];
export const SOURCE_NAME: Record<SourceId, string> = { workday: "Workday", google: "Google Workspace" };
export const RESOLVED_ATTRS = ["first_name", "last_name", "email", "department", "job_title", "manager", "location", "employment_status", "start_date"];
export const QUALITY_ATTRS = ["department", "job_title", "manager", "location", "employment_status"];
export const RECONCILABLE = ["department", "location", "job_title"];

export const allAttributes = (s: AppState): Attribute[] => [...CORE_ATTRIBUTES, ...s.customAttributes];
export const attrLabel = (s: AppState, key: string) => allAttributes(s).find((a) => a.key === key)?.label ?? key;

export function isCompatible(field: FieldType, attr: AttrType): boolean {
  switch (attr) {
    case "string": return field === "string" || field === "email";
    case "email": return field === "email";
    case "person": return field === "email" || field === "string";
    case "status": return field === "string" || field === "boolean";
    case "date": return field === "date";
  }
}

export function transformationFor(field: FieldType, attr: AttrType): string | undefined {
  if (field === "boolean" && attr === "status") return "true → Suspended, false → Active";
  if (attr === "person" && field === "email") return "Manager email → employee name";
  if (field === "date") return "Timestamp → date (YYYY-MM-DD)";
  return undefined;
}

export interface MappingIssue { mappingId: string; level: "error" | "warning"; message: string }

export function validateMappings(s: AppState, mappings: FieldMapping[]): MappingIssue[] {
  const issues: MappingIssue[] = [];
  const attrs = allAttributes(s);
  for (const m of mappings) {
    if (!m.destination || m.status === "rejected" || m.status === "ignored") continue;
    const f = s.sources[m.sourceId].fields.find((x) => x.name === m.sourceField);
    const a = attrs.find((x) => x.key === m.destination);
    if (f && a && !isCompatible(f.type, a.type)) issues.push({ mappingId: m.id, level: "error", message: `${f.type} field can't populate ${a.label} (${a.type}).` });
    if (a?.derived) issues.push({ mappingId: m.id, level: "error", message: `${a.label} is derived automatically and can't be mapped.` });
    const dup = mappings.filter((o) => o.sourceId === m.sourceId && o.destination === m.destination && o.status !== "rejected" && o.status !== "ignored");
    if (dup.length > 1) issues.push({ mappingId: m.id, level: "error", message: `${a?.label ?? m.destination} is already populated by another ${SOURCE_NAME[m.sourceId]} field.` });
  }
  return issues;
}

const active = (m: FieldMapping) => !!m.destination && (m.status === "accepted" || m.status === "custom");

export interface Ctx {
  state: AppState;
  mappings: FieldMapping[];
  index: Record<SourceId, Map<string, RawRecord>>;
  idField: Record<SourceId, string | null>;
  emailToName: Map<string, string>;
}

export function buildCtx(state: AppState, mappings = state.mappings): Ctx {
  const idField = {} as Record<SourceId, string | null>;
  const index = {} as Record<SourceId, Map<string, RawRecord>>;
  for (const sid of SOURCE_IDS) {
    // Records join on the source field mapped to Employee ID; fall back to the discovered id field.
    const m = mappings.find((x) => x.sourceId === sid && active(x) && x.destination === "employee_id");
    const fallback = state.sources[sid].fields.find((f) => f.suggested === "employee_id")?.name ?? null;
    idField[sid] = m?.sourceField ?? fallback;
    const map = new Map<string, RawRecord>();
    if (state.sources[sid].connected && idField[sid]) {
      for (const r of state.records[sid]) {
        const id = r[idField[sid]!];
        if (id && !map.has(id)) map.set(id, r);
      }
    }
    index[sid] = map;
  }
  const emailToName = new Map<string, string>();
  for (const p of Object.values(state.profiles)) emailToName.set((p.values["email"] ?? "").toLowerCase(), `${p.values["first_name"]} ${p.values["last_name"]}`);
  return { state, mappings, index, idField, emailToName };
}

export function normalize(state: AppState, attribute: string, value: string): { value: string; from?: string } {
  if (!value) return { value };
  const g = state.groups.find((x) => x.status === "approved" && x.attribute === attribute && x.values.some((v) => v.toLowerCase() === value.toLowerCase()));
  return g && g.standard !== value ? { value: g.standard, from: value } : { value };
}

/** Value a source provides for an attribute: undefined = not mapped / no record, "" = empty. */
export function sourceValue(ctx: Ctx, sid: SourceId, empId: string, attribute: string): { raw?: string; value?: string; from?: string } {
  const m = ctx.mappings.find((x) => x.sourceId === sid && active(x) && x.destination === attribute);
  const rec = ctx.index[sid].get(empId);
  if (!m || !rec) return {};
  let raw = (rec[m.sourceField] ?? "").trim();
  const f = ctx.state.sources[sid].fields.find((x) => x.name === m.sourceField);
  const a = allAttributes(ctx.state).find((x) => x.key === attribute);
  let v = raw;
  if (f?.type === "boolean" && a?.type === "status") v = raw === "true" ? "Suspended" : raw === "false" ? "Active" : "";
  else if (f?.type === "date") v = raw.slice(0, 10);
  else if (a?.type === "person" && raw.includes("@")) v = ctx.emailToName.get(raw.toLowerCase()) ?? raw;
  const n = normalize(ctx.state, attribute, v);
  raw = raw ?? "";
  return n.from ? { raw, value: n.value, from: n.from } : { raw, value: n.value };
}

export interface Resolution {
  empId: string;
  attribute: string;
  current: string;
  value: string;
  source: SourceId | "existing" | null;
  reason: string;
  sources: Record<SourceId, { raw?: string; value?: string; from?: string }>;
  overwrite: boolean;
  emptyIncoming: boolean;
}

export function resolve(ctx: Ctx, empId: string, attribute: string): Resolution {
  const s = ctx.state;
  const current = s.profiles[empId]?.values[attribute] ?? "";
  const rule = s.priority.find((r) => r.attribute === attribute) ?? { attribute, order: SOURCE_IDS, empty: "keep" as const };
  const sources = { workday: sourceValue(ctx, "workday", empId, attribute), google: sourceValue(ctx, "google", empId, attribute) };
  const mapped = rule.order.filter((sid) => sources[sid].value !== undefined);
  let value = current, source: Resolution["source"] = "existing", reason = "No connected source maps this attribute — existing value kept.";
  let emptyIncoming = false;
  if (mapped.length) {
    const primary = mapped[0];
    const pv = sources[primary].value!;
    if (pv) {
      value = pv; source = primary;
      reason = `${SOURCE_NAME[primary]} is the ${primary === rule.order[0] ? "primary" : "only mapped"} source for this attribute.`;
      if (sources[primary].from) reason += ` “${sources[primary].from}” standardised to “${pv}”.`;
    } else {
      emptyIncoming = true;
      const secondary = mapped[1];
      const sv = secondary ? sources[secondary].value : undefined;
      if (rule.empty === "secondary" && sv) { value = sv; source = secondary!; reason = `${SOURCE_NAME[primary]} is empty — fell back to ${SOURCE_NAME[secondary!]}.`; }
      else if (rule.empty === "clear") { value = ""; source = primary; reason = `${SOURCE_NAME[primary]} is empty and clearing is explicitly permitted.`; }
      else { value = current; source = "existing"; reason = `${SOURCE_NAME[primary]} is empty — existing Corma value protected.`; }
    }
  }
  if (s.profiles[empId]?.protectedAttributes?.includes(attribute) && value !== current) {
    return { empId, attribute, current, value: current, source: "existing", reason: "This value was explicitly kept by an administrator and is protected from later syncs.", sources, overwrite: false, emptyIncoming };
  }
  const overwrite = !!s.profiles[empId]?.manual.includes(attribute) && value !== current;
  return { empId, attribute, current, value, source, reason, sources, overwrite, emptyIncoming };
}

export const employeeIds = (s: AppState) => Object.keys(s.profiles).sort();

export function pendingChanges(state: AppState, mappings = state.mappings): Resolution[] {
  const ctx = buildCtx(state, mappings);
  const attrs = [...RESOLVED_ATTRS, ...state.customAttributes.map((a) => a.key)];
  const out: Resolution[] = [];
  for (const id of employeeIds(state)) for (const a of attrs) {
    const r = resolve(ctx, id, a);
    if (r.value !== r.current) out.push(r);
  }
  return out;
}

/** Apply reviewed changes without mutating the prior state, so the same rules can be tested directly. */
export function applyConfiguration(state: AppState): { state: AppState; applied: number; employees: number } {
  const changes = pendingChanges(state);
  const profiles = structuredClone(state.profiles);
  const touched = new Set<string>();
  let applied = 0;
  for (const c of changes) {
    if (state.decisions[`${c.empId}:*`] === "exclude") continue;
    const decision = state.decisions[`${c.empId}:${c.attribute}`];
    if (decision === "keep" || decision === "exclude" || (c.overwrite && decision !== "apply")) continue;
    profiles[c.empId].values[c.attribute] = c.value;
    if (c.overwrite) profiles[c.empId].manual = profiles[c.empId].manual.filter((a) => a !== c.attribute);
    if (c.attribute === "first_name" || c.attribute === "last_name") profiles[c.empId].values["full_name"] = `${profiles[c.empId].values["first_name"]} ${profiles[c.empId].values["last_name"]}`;
    touched.add(c.empId);
    applied++;
  }
  // Kept values become manually maintained, so later syncs keep protecting them.
  for (const [key, decision] of Object.entries(state.decisions)) {
    const [emp, attribute] = key.split(":");
    if (decision === "keep" && attribute !== "*" && profiles[emp]) {
      if (!profiles[emp].manual.includes(attribute)) profiles[emp].manual.push(attribute);
      profiles[emp].protectedAttributes = [...new Set([...(profiles[emp].protectedAttributes ?? []), attribute])];
    }
  }
  return { state: { ...state, profiles, decisions: {} }, applied, employees: touched.size };
}

export interface Conflict { empId: string; attribute: string; workday: string; google: string; resolved: Resolution }
export function conflicts(state: AppState): Conflict[] {
  const ctx = buildCtx(state);
  const out: Conflict[] = [];
  for (const id of employeeIds(state)) for (const a of RESOLVED_ATTRS) {
    const w = sourceValue(ctx, "workday", id, a).value, g = sourceValue(ctx, "google", id, a).value;
    if (w && g && w.toLowerCase() !== g.toLowerCase()) out.push({ empId: id, attribute: a, workday: w, google: g, resolved: resolve(ctx, id, a) });
  }
  return out;
}

/** Distinct incoming values per attribute across connected sources, with employee counts. */
export function incomingValues(state: AppState, attribute: string) {
  const ctx = buildCtx(state);
  const map = new Map<string, { value: string; sources: Set<SourceId>; employees: Set<string> }>();
  for (const sid of SOURCE_IDS) for (const [id] of ctx.index[sid]) {
    if (!state.profiles[id]) continue;
    const m = ctx.mappings.find((x) => x.sourceId === sid && active(x) && x.destination === attribute);
    const raw = m ? ctx.index[sid].get(id)?.[m.sourceField]?.trim() : undefined;
    if (!raw) continue;
    const e = map.get(raw) ?? { value: raw, sources: new Set(), employees: new Set() };
    e.sources.add(sid); e.employees.add(id); map.set(raw, e);
  }
  return [...map.values()].sort((a, b) => b.employees.size - a.employees.size || a.value.localeCompare(b.value));
}

export function standardValues(state: AppState, attribute: string) {
  return state.groups.filter((g) => g.status === "approved" && g.attribute === attribute).map((g) => g.standard);
}

export function unmappedFields(state: AppState) {
  return state.mappings.filter((m) => state.sources[m.sourceId].connected && !m.destination && m.status !== "ignored")
    .concat(state.mappings.filter((m) => m.destination && m.status === "suggested"));
}

export function metrics(state: AppState) {
  const ids = employeeIds(state);
  const fields = RESOLVED_ATTRS;
  let filled = 0;
  for (const id of ids) for (const a of fields) if (state.profiles[id].values[a]) filled++;
  const pending = pendingChanges(state);
  const pendingKey = new Set(pending.map((p) => `${p.empId}:${p.attribute}`));
  const quality = Object.fromEntries(QUALITY_ATTRS.map((a) => {
    const standards = RECONCILABLE.includes(a) && a !== "job_title" ? new Set(standardValues(state, a)) : null;
    const ok = ids.filter((id) => {
      const v = state.profiles[id].values[a];
      return v && !pendingKey.has(`${id}:${a}`) && (!standards || standards.has(v));
    }).length;
    return [a, Math.round((ok / ids.length) * 100)];
  })) as Record<string, number>;
  return {
    total: ids.length,
    completeness: Math.round((filled / (ids.length * fields.length)) * 100),
    unmapped: unmappedFields(state).length,
    conflicts: conflicts(state).length,
    newValues: state.alerts.filter((a) => a.status === "open").length,
    pending: pending.length,
    quality,
  };
}

export interface Check { id: string; label: string; level: "pass" | "info" | "warning" | "error"; detail: string }
export function validationChecks(state: AppState): Check[] {
  const ctx = buildCtx(state);
  const checks: Check[] = [];
  const rec = (sid: SourceId) => (state.sources[sid].connected ? state.records[sid] : []);
  const missing: string[] = [], dupes: string[] = [], badEmail: string[] = [];
  for (const sid of SOURCE_IDS) {
    const idf = ctx.idField[sid];
    const seen = new Map<string, number>();
    const emailField = state.sources[sid].fields.find((f) => f.suggested === "email")?.name;
    for (const r of rec(sid)) {
      const id = idf ? r[idf] : "";
      if (!id) missing.push(`${SOURCE_NAME[sid]}: ${emailField ? r[emailField] : "record"}`);
      else seen.set(id, (seen.get(id) ?? 0) + 1);
      const e = emailField ? r[emailField] : "";
      if (e && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(e)) badEmail.push(`${SOURCE_NAME[sid]}: ${e}`);
    }
    for (const [id, n] of seen) if (n > 1) dupes.push(`${SOURCE_NAME[sid]}: ${id} ×${n}`);
  }
  const pending = pendingChanges(state);
  const empty = SOURCE_IDS.length ? countEmpty(ctx) : 0;
  const typeIssues = validateMappings(state, state.mappings);
  const unmapped = unmappedFields(state).length;
  const unresolvedOverwrites = pending.filter((p) => p.overwrite && !state.decisions[`${p.empId}:${p.attribute}`] && !state.decisions[`${p.empId}:*`]).length;
  const conf = conflicts(state).length;
  checks.push({ id: "ids", label: "Missing employee identifiers", level: missing.length ? "warning" : "pass", detail: missing.length ? `${missing.length} record(s) skipped: ${missing.join(", ")}` : "Every record has an ID." });
  checks.push({ id: "email", label: "Invalid email formats", level: badEmail.length ? "warning" : "pass", detail: badEmail.length ? badEmail.join(", ") : "All emails are valid." });
  checks.push({ id: "dupes", label: "Duplicate employee identifiers", level: dupes.length ? "warning" : "pass", detail: dupes.length ? `${dupes.join(", ")} — the first record is used, duplicates ignored.` : "No duplicates." });
  checks.push({ id: "empty", label: "Empty incoming values", level: empty ? "info" : "pass", detail: empty ? `${empty} empty value(s) — handled by each attribute's empty-value rule.` : "No empty incoming values." });
  checks.push({ id: "types", label: "Incompatible field types", level: typeIssues.length ? "error" : "pass", detail: typeIssues.length ? typeIssues.map((t) => t.message).join(" ") : "All mapped types are compatible." });
  checks.push({ id: "overwrite", label: "Potential data overwrites", level: unresolvedOverwrites ? "error" : pending.some((p) => p.overwrite) ? "pass" : "pass", detail: unresolvedOverwrites ? `${unresolvedOverwrites} manually maintained value(s) need a decision.` : "No unreviewed overwrites." });
  checks.push({ id: "unmapped", label: "Unmapped fields", level: unmapped ? "info" : "pass", detail: unmapped ? `${unmapped} field(s) still need a mapping decision.` : "Every field has a decision." });
  checks.push({ id: "conflicts", label: "Source conflicts", level: conf ? "info" : "pass", detail: conf ? `${conf} conflict(s), each resolved by its attribute's source priority.` : "Sources agree." });
  return checks;
}

function countEmpty(ctx: Ctx) {
  let n = 0;
  for (const id of employeeIds(ctx.state)) for (const a of RESOLVED_ATTRS) for (const sid of SOURCE_IDS) if (sourceValue(ctx, sid, id, a).value === "") n++;
  return n;
}

export function suggestMappings(state: AppState, sid: SourceId, now: string): FieldMapping[] {
  const attrs = allAttributes(state);
  return state.sources[sid].fields.map((f) => {
    const a = attrs.find((x) => x.key === f.suggested);
    return { id: `${sid}:${f.name}`, sourceId: sid, sourceField: f.name, destination: f.suggested, status: "suggested", transformation: a ? transformationFor(f.type, a.type) : undefined, updatedAt: now };
  });
}
