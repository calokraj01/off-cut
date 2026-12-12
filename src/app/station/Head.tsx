import type { ReactNode } from "react";

export function StationHead({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-head" style={{ marginBottom: 24 }}>
      <div>
        <h1 style={{ fontSize: "var(--step-3)" }}>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {actions}
    </header>
  );
}
