import { describe, expect, it } from "vitest";
import { applyConfiguration, buildCtx, pendingChanges, resolve, suggestMappings, validationChecks } from "./engine";
import { NEW_VALUE_SCENARIO, SUGGESTED_GROUPS, seedState } from "./seed";
import type { AppState } from "./types";

function configuredState(): AppState {
  const state = seedState();
  state.sources.workday.connected = true;
  state.sources.google.connected = true;
  state.mappings = (["workday", "google"] as const).flatMap((sourceId, index) =>
    suggestMappings(state, sourceId, `2026-11-02T09:0${index}:00.000Z`).map((mapping) => ({
      ...mapping,
      status: mapping.destination ? "accepted" as const : "ignored" as const,
    })),
  );
  state.groups = SUGGESTED_GROUPS.map((group, index) => ({ ...group, id: `group-${index}`, status: "approved" as const }));
  return state;
}

describe("Corma resolution and application rules", () => {
  it("standardises Tech to Engineering after the suggested group is approved", () => {
    const change = pendingChanges(configuredState()).find((c) => c.empId === "EMP001" && c.attribute === "department");

    expect(change?.current).toBe("Tech");
    expect(change?.value).toBe("Engineering");
    expect(change?.source).toBe("workday");
  });

  it("flags EMP020's manually maintained job title as an overwrite requiring a decision", () => {
    const state = configuredState();
    const change = pendingChanges(state).find((c) => c.empId === "EMP020" && c.attribute === "job_title");

    expect(change?.current).toBe("Machine Learning Specialist");
    expect(change?.value).toBe("ML Engineer");
    expect(change?.sources.google.value).toBe("Machine Learning Engineer");
    expect(change?.overwrite).toBe(true);
    expect(validationChecks(state).find((c) => c.id === "overwrite")?.level).toBe("error");
  });

  it("keeps EMP020's existing job title when the administrator chooses Keep", () => {
    const state = configuredState();
    state.decisions["EMP020:job_title"] = "keep";

    const result = applyConfiguration(state);

    expect(result.state.profiles.EMP020.values["job_title"]).toBe("Machine Learning Specialist");
    expect(result.state.profiles.EMP020.manual).toContain("job_title");
    expect(result.state.profiles.EMP020.protectedAttributes).toContain("job_title");
    expect(pendingChanges(result.state).find((c) => c.empId === "EMP020" && c.attribute === "job_title")).toBeUndefined();
    expect(pendingChanges(result.state)).toHaveLength(0);
    expect(validationChecks(state).find((c) => c.id === "overwrite")?.level).toBe("pass");
  });

  it("overwrites EMP020's job title only after explicit Apply approval", () => {
    const state = configuredState();
    state.decisions["EMP020:job_title"] = "apply";

    const result = applyConfiguration(state);

    expect(result.state.profiles.EMP020.values["job_title"]).toBe("ML Engineer");
    expect(result.state.profiles.EMP020.manual).not.toContain("job_title");
  });

  it("excludes every pending change for an excluded employee", () => {
    const state = configuredState();
    state.decisions["EMP001:*"] = "exclude";

    const result = applyConfiguration(state);

    expect(result.state.profiles.EMP001.values["department"]).toBe("Tech");
    expect(result.state.profiles.EMP002.values["department"]).toBe("Human Resources");
  });

  it("protects an existing value by default when the primary source is empty", () => {
    const state = configuredState();
    state.records.workday[0].department_name = "";

    const resolution = resolve(buildCtx(state), "EMP001", "department");

    expect(resolution.value).toBe("Tech");
    expect(resolution.source).toBe("existing");
    expect(resolution.emptyIncoming).toBe(true);
  });

  it("uses the secondary source or clears only when that empty-value rule is selected", () => {
    const state = configuredState();
    state.records.workday[0].department_name = "";
    state.priority.find((rule) => rule.attribute === "department")!.empty = "secondary";
    expect(resolve(buildCtx(state), "EMP001", "department").value).toBe("Engineering");

    state.priority.find((rule) => rule.attribute === "department")!.empty = "clear";
    expect(resolve(buildCtx(state), "EMP001", "department").value).toBe("");
  });

  it("reports the seeded missing ID, duplicate ID and invalid email", () => {
    const checks = validationChecks(configuredState());

    expect(checks.find((c) => c.id === "ids")?.detail).toContain("contractor01@acmetech.com");
    expect(checks.find((c) => c.id === "dupes")?.detail).toContain("EMP016 ×2");
    expect(checks.find((c) => c.id === "email")?.detail).toContain("charlotte.hall@acmetech");
  });

  it("keeps the new-value scenario tied to Mason Clark and Evelyn Green", () => {
    expect(NEW_VALUE_SCENARIO.value).toBe("AI Research");
    expect(NEW_VALUE_SCENARIO.employees).toEqual(["EMP013", "EMP020"]);
  });
});
