import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";

const ICONS = { error: CircleAlert, success: CircleCheck, info: Info, warn: TriangleAlert };

export function Alert({ tone = "info", children, id }: { tone?: keyof typeof ICONS; children: ReactNode; id?: string }) {
  const Icon = ICONS[tone];
  return (
    <div className={`alert alert--${tone}`} role={tone === "error" ? "alert" : "status"} id={id}>
      <Icon aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon}
      <h3>{title}</h3>
      {children && <p style={{ maxWidth: "44ch" }}>{children}</p>}
      {action}
    </div>
  );
}
