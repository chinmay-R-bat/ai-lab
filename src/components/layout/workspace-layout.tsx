import type { ReactNode } from "react";
import { AppNavigation } from "@/components/layout/app-navigation";

export function WorkspaceLayout({
  activePath,
  children,
}: {
  activePath: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-10 lg:px-10 lg:py-12">
      <aside className="min-w-0 lg:pt-1 print:hidden">
        <AppNavigation activePath={activePath} />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
