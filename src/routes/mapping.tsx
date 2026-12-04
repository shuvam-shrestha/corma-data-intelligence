import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, Page, PageHeader } from "@/components/corma/ui";

export const Route = createFileRoute("/mapping")({
  head: () => ({ meta: [{ title: "Field Mapping — Corma Data Intelligence" }] }),
  component: Screen,
});

function Screen() {
  return (
    <>
      <PageHeader title="Field Mapping" crumbs={["Field Mapping"]} />
      <Page><EmptyState title="Coming next" description="This screen hasn't been built yet." /></Page>
    </>
  );
}
