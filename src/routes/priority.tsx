import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, Page, PageHeader } from "@/components/corma/ui";

export const Route = createFileRoute("/priority")({
  head: () => ({ meta: [{ title: "Source Priority — Corma Data Intelligence" }] }),
  component: Screen,
});

function Screen() {
  return (
    <>
      <PageHeader title="Source Priority" crumbs={["Source Priority"]} />
      <Page><EmptyState title="Coming next" description="This screen hasn't been built yet." /></Page>
    </>
  );
}
