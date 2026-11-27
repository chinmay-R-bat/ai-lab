import Link from "next/link";
import {
  Bookmark,
  BriefcaseBusiness,
  Compass,
  Map,
  Settings2,
} from "lucide-react";
import { cn } from "@/lib/cn";

const items = [
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/plan/new", label: "Plan a trip", icon: Map },
  { href: "/trips", label: "My trips", icon: BriefcaseBusiness },
  { href: "/saved", label: "Saved places", icon: Bookmark },
  { href: "/settings", label: "Settings", icon: Settings2 },
];

export function AppNavigation({ activePath }: { activePath: string }) {
  return (
    <nav aria-label="Travel workspace navigation">
      <p className="mb-3 hidden px-3 text-xs font-semibold uppercase text-text-muted lg:block">
        Your workspace
      </p>
      <div className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {items.map(({ href, label, icon: Icon }) => {
          const active = activePath === href || activePath.startsWith(`${href}/`);

          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary",
                active
                  ? "bg-primary/10 font-semibold text-primary"
                  : "text-text-muted hover:bg-surface-muted hover:text-foreground",
              )}
            >
              <Icon aria-hidden="true" className="size-4" strokeWidth={1.8} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
