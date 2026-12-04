import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, Page, PageHeader } from "@/components/corma/ui";

export const Route = createFileRoute("/sources")({
  head: () => ({ meta: [{ title: "Connected Sources — Corma Data Intelligence" }] }),
  component: Screen,
});

function Screen() {
  return (
    <>
      <PageHeader title="Connected Sources" crumbs={["Connected Sources"]} />
      <Page><EmptyState title="Coming next" description="This screen hasn't been built yet." /></Page>
    </>
  );
}
