import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, Page, PageHeader } from "@/components/corma/ui";

export const Route = createFileRoute("/reconciliation")({
  head: () => ({ meta: [{ title: "Value Reconciliation — Corma Data Intelligence" }] }),
  component: Screen,
});

function Screen() {
  return (
    <>
      <PageHeader title="Value Reconciliation" crumbs={["Value Reconciliation"]} />
      <Page><EmptyState title="Coming next" description="This screen hasn't been built yet." /></Page>
    </>
  );
}
