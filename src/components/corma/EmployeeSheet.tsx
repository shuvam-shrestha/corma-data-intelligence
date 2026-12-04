import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCorma } from "@/lib/corma/store";
import { RESOLVED_ATTRS, attrLabel, buildCtx, resolve } from "@/lib/corma/engine";
import { SourceLogo, StatusBadge, Val } from "./ui";
import { Lock } from "lucide-react";

export function EmployeeSheet() {
  const { state, employeeId, openEmployee } = useCorma();
  const p = employeeId ? state.profiles[employeeId] : null;
  const ctx = buildCtx(state);
  return (
    <Sheet open={!!p} onOpenChange={(o) => !o && openEmployee(null)}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {p && (
          <>
            <SheetHeader>
              <SheetTitle>{p.values["full_name"]}</SheetTitle>
              <SheetDescription>{p.employee_id} · {p.values["email"]}</SheetDescription>
            </SheetHeader>
            <div className="mt-4 space-y-2 px-4 pb-6">
              {RESOLVED_ATTRS.map((a) => {
                const r = resolve(ctx, p.employee_id, a);
                const changes = r.value !== r.current;
                return (
                  <div key={a} className="rounded-md border p-3">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-medium text-muted-foreground">{attrLabel(state, a)}</div>
                      <div className="flex gap-1">
                        {p.manual.includes(a) && <StatusBadge tone="info"><Lock className="h-3 w-3" />Manual</StatusBadge>}
                        {changes && <StatusBadge tone={r.overwrite ? "danger" : "warning"}>{r.overwrite ? "Overwrite risk" : "Pending change"}</StatusBadge>}
                      </div>
                    </div>
                    <div className="mt-1 text-sm font-medium"><Val v={r.current} />{changes && <span className="text-primary"> → <Val v={r.value} /></span>}</div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                      {(["workday", "google"] as const).map((sid) => (
                        <div key={sid} className="flex items-center gap-1.5 text-muted-foreground">
                          <SourceLogo id={sid} className="h-5 w-5" />
                          {r.sources[sid].value === undefined ? <span className="italic">not mapped</span> : <Val v={r.sources[sid].raw ?? ""} />}
                        </div>
                      ))}
                    </div>
                    <div className="mt-1.5 text-[11px] text-muted-foreground">{r.reason}</div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
