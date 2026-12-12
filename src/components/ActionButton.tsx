"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";

type Result = { ok?: boolean; error?: string; message?: string } | void;

/**
 * A button bound to a server action, with an optional confirmation dialog
 * (and optional reason field). Shows the server's success or error message inline.
 */
export function ActionButton({
  action,
  fields,
  children,
  className = "btn btn--sm",
  confirm,
  reasonLabel,
  pendingLabel = "Working…",
}: {
  action: (formData: FormData) => Promise<Result>;
  fields: Record<string, string>;
  children: ReactNode;
  className?: string;
  confirm?: { title: string; body: string; confirmLabel: string; danger?: boolean };
  reasonLabel?: string;
  pendingLabel?: string;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const reason = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();

  function run() {
    const fd = new FormData();
    Object.entries(fields).forEach(([k, v]) => fd.set(k, v));
    if (reason.current?.value) fd.set("reason", reason.current.value);
    start(async () => {
      try {
        const res = await action(fd);
        if (res && res.error) setMsg({ ok: false, text: res.error });
        else if (res && res.message) setMsg({ ok: true, text: res.message });
        router.refresh();
      } catch (e) {
        // redirect() inside actions throws a special error that Next handles; rethrow it.
        if (e && typeof e === "object" && "digest" in e) throw e;
        setMsg({ ok: false, text: "Something went wrong. Please try again." });
      }
    });
  }

  return (
    <span style={{ display: "inline-flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
      <button
        type="button"
        className={className}
        disabled={pending}
        aria-busy={pending}
        onClick={() => (confirm ? dialog.current?.showModal() : run())}
      >
        {pending ? (
          <>
            <span className="spinner" aria-hidden="true" /> {pendingLabel}
          </>
        ) : (
          children
        )}
      </button>
      {msg && (
        <span role={msg.ok ? "status" : "alert"} className="small" style={{ color: msg.ok ? "var(--mat)" : "var(--red)", fontWeight: 500 }}>
          {msg.text}
        </span>
      )}
      {confirm && (
        <dialog ref={dialog} className="dialog" aria-labelledby={`dlg-${fields.id}-${confirm.confirmLabel}`}>
          <form
            method="dialog"
            className="dialog__body"
            onSubmit={(e) => {
              e.preventDefault();
              dialog.current?.close();
              run();
            }}
          >
            <h2 id={`dlg-${fields.id}-${confirm.confirmLabel}`}>{confirm.title}</h2>
            <p className="muted">{confirm.body}</p>
            {reasonLabel && (
              <div className="field">
                <label htmlFor={`reason-${fields.id}`}>{reasonLabel}</label>
                <textarea id={`reason-${fields.id}`} ref={reason} className="textarea" maxLength={300} style={{ minHeight: 80 }} />
              </div>
            )}
            <div className="row row--end">
              <button type="button" className="btn btn--quiet" onClick={() => dialog.current?.close()}>
                Keep it
              </button>
              <button type="submit" className={confirm.danger ? "btn btn--danger" : "btn"} autoFocus>
                {confirm.confirmLabel}
              </button>
            </div>
          </form>
        </dialog>
      )}
    </span>
  );
}
