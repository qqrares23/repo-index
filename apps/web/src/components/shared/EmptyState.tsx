import type { ReactNode } from "react";

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-box border border-dashed border-base-300 bg-base-100/50 px-6 py-16 text-center">
      <h3 className="text-lg font-semibold">{title}</h3>
      {children && <div className="mt-2 text-base-content/70">{children}</div>}
    </div>
  );
}
