import { Badge } from "@/components/ui/badge";

export function DemoNote({ children = "Illustrative demo data" }: { children?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
      <Badge tone="warning">{children}</Badge>
      <span>Not live prices, opening hours, or availability.</span>
    </div>
  );
}
