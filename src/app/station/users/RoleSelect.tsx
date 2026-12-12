"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setRoleAction } from "@/app/actions/admin";
import { ROLE_LABEL } from "@/lib/roles";
import type { Role } from "@/lib/types";

export function RoleSelect({ id, role }: { id: string; role: Role }) {
  const [value, setValue] = useState<Role>(role);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", gap: 4 }}>
      <label className="sr-only" htmlFor={`role-${id}`}>Role</label>
      <select
        id={`role-${id}`}
        className="select"
        value={value}
        disabled={pending}
        style={{ minWidth: 150, padding: "0.35rem 0.6rem" }}
        onChange={(e) => {
          const next = e.target.value as Role;
          if (next === "super_admin" && !window.confirm("Make this person a super admin? They will be able to manage every account.")) return;
          const prev = value;
          setValue(next);
          const fd = new FormData();
          fd.set("id", id);
          fd.set("role", next);
          start(async () => {
            const res = await setRoleAction(fd);
            if (res.error) {
              setValue(prev);
              setMsg(res.error);
            } else {
              setMsg("Saved");
              router.refresh();
            }
          });
        }}
      >
        {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
      </select>
      {msg && <span role="status" className="small muted">{msg}</span>}
    </span>
  );
}
