import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { NEW_VALUE_SCENARIO, SUGGESTED_GROUPS, seedState } from "./seed";
import { incomingValues, pendingChanges, suggestMappings } from "./engine";
import type { AppState, Decision, EmptyBehaviour, FieldMapping, HistoryEntry, SourceId, ValueGroup } from "./types";

const KEY = "corma-di-v1";
const uid = () => Math.random().toString(36).slice(2, 10);
const nowIso = () => new Date().toISOString();

function log(s: AppState, action: string, description: string, affected = 0): AppState {
  const e: HistoryEntry = { id: uid(), action, description, timestamp: nowIso(), affected };
  return { ...s, history: [e, ...s.history] };
}

function detectNewValues(s: AppState): AppState {
  let next = s;
  for (const attribute of ["department", "location"]) {
    if (!s.groups.some((g) => g.attribute === attribute && g.status === "approved")) continue;
    const known = new Set(s.groups.filter((g) => g.attribute === attribute && g.status !== "rejected").flatMap((g) => g.values.map((v) => v.toLowerCase())));
    for (const iv of incomingValues(next, attribute)) {
      if (known.has(iv.value.toLowerCase())) continue;
      if (next.alerts.some((a) => a.attribute === attribute && a.value === iv.value)) continue;
      next = {
        ...next,
        alerts: [{ id: uid(), detectedAt: nowIso(), sourceId: [...iv.sources][0], attribute, value: iv.value, employeeIds: [...iv.employees].sort(), status: "open" }, ...next.alerts],
      };
      next = log(next, "New value detected", `“${iv.value}” appeared in ${attribute} for ${iv.employees.size} employee(s).`, iv.employees.size);
    }
  }
  return next;
}

function useStoreValue() {
  const [state, setState] = useState<AppState>(seedState);
  const [employeeId, openEmployee] = useState<string | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setState(JSON.parse(raw));
    } catch { /* corrupted demo data: keep the seed */ }
    loaded.current = true;
  }, []);
  useEffect(() => { if (loaded.current) localStorage.setItem(KEY, JSON.stringify(state)); }, [state]);

  const update = useCallback((fn: (s: AppState) => AppState) => setState(fn), []);

  const actions = useMemo(() => ({
    reset: () => update(() => seedState()),
    connectSource: (sid: SourceId) => update((s) => {
      const t = nowIso();
      let n: AppState = { ...s, sources: { ...s.sources, [sid]: { ...s.sources[sid], connected: true, lastSync: t, syncCount: 1 } } };
      const existing = new Set(n.mappings.map((m) => m.id));
      n = { ...n, mappings: [...n.mappings, ...suggestMappings(n, sid, t).filter((m) => !existing.has(m.id))] };
      return log(n, "Source connected", `${s.sources[sid].name} connected (demo). ${s.sources[sid].fields.length} fields and ${s.records[sid].length} records discovered.`, s.records[sid].length);
    }),
    syncSource: (sid: SourceId) => update((s) => {
      let n: AppState = { ...s, sources: { ...s.sources, [sid]: { ...s.sources[sid], lastSync: nowIso(), syncCount: s.sources[sid].syncCount + 1 } } };
      const configured = s.groups.some((g) => g.attribute === "department" && g.status === "approved");
      if (sid === "workday" && configured && !s.records.workday.some((r) => r.department_name === NEW_VALUE_SCENARIO.value)) {
        n = { ...n, records: { ...n.records, workday: n.records.workday.map((r) => NEW_VALUE_SCENARIO.employees.includes(r.employee_id) ? { ...r, department_name: NEW_VALUE_SCENARIO.value } : r) } };
      }
      n = log(n, "Sync completed", `${s.sources[sid].name} sync completed — ${s.records[sid].length} records refreshed.`, s.records[sid].length);
      return detectNewValues(n);
    }),
    setDraft: (draft: FieldMapping[] | null) => update((s) => ({ ...s, mappingDraft: draft })),
    saveDraft: (summary: string) => update((s) => {
      if (!s.mappingDraft) return s;
      const before = new Map(s.mappings.map((m) => [m.id, m]));
      const t = nowIso();
      const mappings = s.mappingDraft.map((m) => {
        const b = before.get(m.id);
        return b && (b.destination !== m.destination || b.status !== m.status) ? { ...m, updatedAt: t } : m;
      });
      let n: AppState = { ...s, mappings, mappingDraft: null };
      if (!n.groups.length && mappings.some((m) => m.destination === "department" && (m.status === "accepted" || m.status === "custom"))) {
        n = { ...n, groups: SUGGESTED_GROUPS.map((g) => ({ ...g, id: uid(), status: "suggested" as const })) };
      }
      return log(n, before.size && [...before.values()].some((m) => m.status !== "suggested") ? "Mapping updated" : "Mapping created", summary);
    }),
    addCustomAttribute: (label: string) => {
      const key = `custom_${label.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
      update((s) => s.customAttributes.some((a) => a.key === key) ? s : log({ ...s, customAttributes: [...s.customAttributes, { key, label, type: "string", custom: true }] }, "Custom attribute created", `“${label}” added to Corma employee attributes.`));
      return key;
    },
    upsertGroup: (g: ValueGroup, message?: string) => update((s) => {
      const exists = s.groups.some((x) => x.id === g.id);
      const n = { ...s, groups: exists ? s.groups.map((x) => (x.id === g.id ? g : x)) : [...s.groups, g] };
      return message ? log(n, message.split(":")[0], message.split(":").slice(1).join(":").trim(), 0) : n;
    }),
    newGroup: (attribute: string, standard: string, values: string[] = []): ValueGroup => ({ id: uid(), attribute, standard, values, status: "suggested", explanation: "Created by administrator." }),
    removeGroup: (id: string) => update((s) => ({ ...s, groups: s.groups.filter((g) => g.id !== id) })),
    setPriority: (attribute: string, order: SourceId[], empty: EmptyBehaviour) => update((s) => {
      const old = s.priority.find((r) => r.attribute === attribute);
      const n = { ...s, priority: s.priority.map((r) => (r.attribute === attribute ? { attribute, order, empty } : r)) };
      const what = old && old.order[0] !== order[0] ? `primary source is now ${order[0] === "workday" ? "Workday" : "Google Workspace"}` : `empty-value rule set to “${empty}”`;
      return log(n, "Source priority changed", `${attribute.replace("_", " ")}: ${what}.`);
    }),
    setDecision: (key: string, d: Decision | null) => update((s) => {
      const decisions = { ...s.decisions };
      if (d) decisions[key] = d; else delete decisions[key];
      return { ...s, decisions };
    }),
    applyChanges: () => {
      let applied = 0;
      update((s) => {
        const changes = pendingChanges(s);
        const profiles = structuredClone(s.profiles);
        const touched = new Set<string>();
        for (const c of changes) {
          if (s.decisions[`${c.empId}:*`] === "exclude") continue;
          const d = s.decisions[`${c.empId}:${c.attribute}`];
          if (d === "keep" || d === "exclude" || (c.overwrite && d !== "apply")) continue;
          profiles[c.empId].values[c.attribute] = c.value;
          if (c.overwrite) profiles[c.empId].manual = profiles[c.empId].manual.filter((a) => a !== c.attribute);
          if (c.attribute === "first_name" || c.attribute === "last_name") profiles[c.empId].values.full_name = `${profiles[c.empId].values.first_name} ${profiles[c.empId].values.last_name}`;
          touched.add(c.empId); applied++;
        }
        // Kept values become manually maintained, so later syncs keep protecting them.
        for (const [k, d] of Object.entries(s.decisions)) {
          const [emp, attr] = k.split(":");
          if (d === "keep" && attr !== "*" && profiles[emp] && !profiles[emp].manual.includes(attr)) profiles[emp].manual.push(attr);
        }
        let n: AppState = { ...s, profiles, decisions: {} };
        n = log(n, "Configuration applied", `${applied} value(s) updated across ${touched.size} employee profile(s).`, touched.size);
        return n;
      });
      return applied;
    },
    resolveAlert: (id: string, status: "resolved" | "ignored" | "deferred" | "open", resolution?: string) => update((s) => {
      const a = s.alerts.find((x) => x.id === id);
      if (!a) return s;
      const n = { ...s, alerts: s.alerts.map((x) => (x.id === id ? { ...x, status, resolution } : x)) };
      return log(n, "Administrator action", `“${a.value}” alert: ${resolution ?? status}.`, a.employeeIds.length);
    }),
    // For the ignored path: remember the value so it isn't re-detected.
    logAction: (action: string, description: string, affected = 0) => update((s) => log(s, action, description, affected)),
  }), [update]);

  return { state, actions, employeeId, openEmployee };
}

type Store = ReturnType<typeof useStoreValue>;
const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreValue();
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useCorma() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useCorma must be used inside StoreProvider");
  return ctx;
}
