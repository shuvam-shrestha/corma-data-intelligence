import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { useCorma } from "@/lib/corma/store";
import { SOURCE_NAME, attrLabel, conflicts } from "@/lib/corma/engine";
import { EmptyState, Page, PageHeader, Panel, SourceLogo, StatusBadge, Td, Th } from "@/components/corma/ui";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { EmptyBehaviour } from "@/lib/corma/types";
import { ArrowLeftRight } from "lucide-react";

export const Route = createFileRoute("/priority")({
  head: () => ({ meta: [
    { title: "Source Priority — Corma Data Intelligence" },
    { name: "description", content: "Choose which system wins for each attribute." },
    { property: "og:title", content: "Source Priority — Corma Data Intelligence" },
    { property: "og:description", content: "Choose which system wins for each attribute." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Screen,
});

const emptyLabel: Record<EmptyBehaviour, string> = { keep: "Keep existing Corma value", secondary: "Use secondary source", clear: "Clear the value" };

function Screen() {
  const { state, actions, openEmployee } = useCorma();
  const list = conflicts(state);
  return (
    <>
      <PageHeader title="Source Priority" crumbs={["Source Priority"]} description="When Workday and Google Workspace disagree, the primary source wins. Choose what happens when the primary source is empty." />
      <Page>
        <Panel title="Priority per attribute">
          <table className="w-full">
            <thead><tr className="border-b"><Th>Attribute</Th><Th>Primary</Th><Th /><Th>Secondary</Th><Th>When primary is empty</Th></tr></thead>
            <tbody>
              {state.priority.map((r) => (
                <tr key={r.attribute} className="border-b last:border-0">
                  <Td className="font-medium">{attrLabel(state, r.attribute)}</Td>
                  <Td><span className="flex items-center gap-2"><SourceLogo id={r.order[0]!} />{SOURCE_NAME[r.order[0]!]}</span></Td>
                  <Td><Button size="sm" variant="ghost" aria-label={`Swap priority for ${r.attribute}`} onClick={() => { actions.setPriority(r.attribute, [...r.order].reverse(), r.empty); toast.success(`${attrLabel(state, r.attribute)}: ${SOURCE_NAME[r.order[1]!]} is now primary`); }}><ArrowLeftRight className="h-4 w-4" />Swap</Button></Td>
                  <Td><span className="flex items-center gap-2 text-muted-foreground"><SourceLogo id={r.order[1]!} />{SOURCE_NAME[r.order[1]!]}</span></Td>
                  <Td>
                    <Select value={r.empty} onValueChange={(v) => actions.setPriority(r.attribute, r.order, v as EmptyBehaviour)}>
                      <SelectTrigger className={`h-8 w-56 ${r.empty === "clear" ? "border-destructive text-destructive" : ""}`}><SelectValue /></SelectTrigger>
                      <SelectContent>{(Object.keys(emptyLabel) as EmptyBehaviour[]).map((k) => <SelectItem key={k} value={k}>{emptyLabel[k]}</SelectItem>)}</SelectContent>
                    </Select>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title={`Source conflicts (${list.length})`} description="Where the two systems send different values, after standardisation">
          {list.length === 0 ? <EmptyState title="No conflicts" description="Connect and map both sources to compare them." /> : (
            <table className="w-full">
              <thead><tr className="border-b"><Th>Employee</Th><Th>Attribute</Th><Th>Workday</Th><Th>Google Workspace</Th><Th>Corma will use</Th></tr></thead>
              <tbody>
                {list.map((c) => (
                  <tr key={`${c.empId}-${c.attribute}`} className="cursor-pointer border-b last:border-0 hover:bg-muted/50" onClick={() => openEmployee(c.empId)}>
                    <Td className="font-medium">{state.profiles[c.empId]?.values["full_name"]}</Td>
                    <Td>{attrLabel(state, c.attribute)}</Td>
                    <Td>{c.workday}</Td>
                    <Td>{c.google}</Td>
                    <Td><StatusBadge tone="primary">{c.resolved.value || "—"}</StatusBadge></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </Page>
    </>
  );
}
