import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, Page, PageHeader } from "@/components/corma/ui";

export const Route = createFileRoute("/monitoring")({
  head: () => ({ meta: [{ title: "Monitoring & History — Corma Data Intelligence" }] }),
  component: Screen,
});

function Screen() {
  return (
    <>
      <PageHeader title="Monitoring & History" crumbs={["Monitoring & History"]} />
      <Page><EmptyState title="Coming next" description="This screen hasn't been built yet." /></Page>
    </>
  );
}
