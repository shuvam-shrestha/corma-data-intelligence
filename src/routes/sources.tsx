import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { useCorma } from "@/lib/corma/store";
import { SOURCE_IDS } from "@/lib/corma/engine";
import { Page, PageHeader, Panel, SourceLogo, StatusBadge, Td, Th, fmtTime } from "@/components/corma/ui";
import { Button } from "@/components/ui/button";
import { ArrowRight, Plug, RefreshCw } from "lucide-react";

export const Route = createFileRoute("/sources")({
  head: () => ({ meta: [
    { title: "Connected Sources — Corma Data Intelligence" },
    { name: "description", content: "Connect Workday and Google Workspace." },
    { property: "og:title", content: "Connected Sources — Corma Data Intelligence" },
    { property: "og:description", content: "Connect Workday and Google Workspace." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Screen,
});

function Screen() {
  const { state, actions } = useCorma();
  const allConnected = SOURCE_IDS.every((s) => state.sources[s].connected);
  return (
    <>
      <PageHeader title="Connected Sources" crumbs={["Connected Sources"]} description="Systems that send employee data to Corma. Connections are simulated with Acme demo data."
        actions={allConnected && <Button asChild><Link to="/mapping">Review field mappings<ArrowRight className="h-4 w-4" /></Link></Button>} />
      <Page>
        <div className="grid gap-6 lg:grid-cols-2">
          {SOURCE_IDS.map((sid) => {
            const src = state.sources[sid];
            return (
              <Panel key={sid}
                title={<span className="flex items-center gap-2"><SourceLogo id={sid} />{src.name}<span className="text-xs font-normal text-muted-foreground">{src.type}</span></span>}
                actions={src.connected ? <StatusBadge tone="success">Connected</StatusBadge> : <StatusBadge>Not connected</StatusBadge>}>
                <div className="space-y-4 p-4">
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div><div className="text-xs text-muted-foreground">Records</div><div className="font-medium">{src.connected ? state.records[sid].length : "—"}</div></div>
                    <div><div className="text-xs text-muted-foreground">Fields</div><div className="font-medium">{src.connected ? src.fields.length : "—"}</div></div>
                    <div><div className="text-xs text-muted-foreground">Last sync</div><div className="font-medium">{fmtTime(src.lastSync)}</div></div>
                  </div>
                  {src.connected ? (
                    <>
                      <div className="flex flex-wrap gap-1.5">{src.fields.map((f) => <code key={f.name} className="rounded bg-muted px-1.5 py-0.5 text-xs">{f.name}</code>)}</div>
                      <Button variant="outline" onClick={() => { actions.syncSource(sid); toast.success(`${src.name} sync completed`); }}><RefreshCw className="h-4 w-4" />Sync now</Button>
                    </>
                  ) : (
                    <Button onClick={() => { actions.connectSource(sid); toast.success(`${src.name} connected — field mappings suggested`); }}><Plug className="h-4 w-4" />Connect {src.name}</Button>
                  )}
                </div>
              </Panel>
            );
          })}
        </div>
        {SOURCE_IDS.filter((sid) => state.sources[sid].connected).map((sid) => {
          const fields = state.sources[sid].fields.map((f) => f.name);
          return (
            <Panel key={sid} title={`${state.sources[sid].name} — raw records`} description="Exactly as received, before mapping or standardisation">
              <div className="max-h-80 overflow-auto">
                <table className="w-full"><thead className="sticky top-0 bg-card"><tr className="border-b">{fields.map((f) => <Th key={f}>{f}</Th>)}</tr></thead>
                  <tbody>{state.records[sid].map((r, i) => <tr key={i} className="border-b last:border-0">{fields.map((f) => <Td key={f} className="whitespace-nowrap text-xs">{r[f] || <span className="italic text-muted-foreground">empty</span>}</Td>)}</tr>)}</tbody>
                </table>
              </div>
            </Panel>
          );
        })}
      </Page>
    </>
  );
}
