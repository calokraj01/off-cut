import type { ReactNode } from "react";

export function AuthShell({ children, quote }: { children: ReactNode; quote?: ReactNode }) {
  return (
    <div className="auth">
      <aside className="auth__art" aria-hidden="true">
        <p className="eyebrow" style={{ color: "#a9c4b7" }}>OFF-CUT</p>
        <div>
          <h2>{quote ?? <>Someone’s leftovers are your next model.</>}</h2>
          <p style={{ marginTop: 20, color: "#c6d6cd", maxWidth: "38ch" }}>
            Find → Reserve → Collect → Create → Pass on.
          </p>
        </div>
        <div className="composition" style={{ maxWidth: 360, marginLeft: 0, aspectRatio: "1.4", boxShadow: "none", border: "1px solid rgba(255,255,255,.18)" }}>
          <div className="composition__sheet composition__sheet--a" />
          <div className="composition__sheet composition__sheet--b" />
          <div className="composition__sheet composition__sheet--c" />
          <div className="composition__cut" />
        </div>
      </aside>
      <div className="auth__form">
        <div className="auth__card">{children}</div>
      </div>
    </div>
  );
}
