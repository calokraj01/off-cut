import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { ActionButton } from "@/components/ActionButton";
import { setSuspendedAction } from "@/app/actions/admin";
import { ROLE_LABEL } from "@/lib/roles";
import { formatDate } from "@/lib/format";
import { StationHead } from "../Head";
import { RoleSelect } from "./RoleSelect";

export const metadata: Metadata = { title: "Users & roles" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireSuperAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase().slice(0, 80);
  const all = await getRepo().adminListUsers(me);
  const users = q ? all.filter((u) => `${u.full_name} ${u.email} ${u.department}`.toLowerCase().includes(q)) : all;
  const counts = { students: all.filter((u) => u.role === "student").length, staff: all.filter((u) => u.role !== "student").length, suspended: all.filter((u) => u.is_suspended).length };

  return (
    <>
      <StationHead title="Users & roles">
        {counts.students} students · {counts.staff} staff · {counts.suspended} suspended. Role changes and suspensions are enforced by the database, not just this page.
      </StationHead>
      <form className="search-bar" role="search" action="/station/users" method="get" style={{ marginBottom: 16 }}>
        <div className="search-bar__input">
          <label htmlFor="u-q" className="sr-only">Search people</label>
          <input id="u-q" name="q" type="search" defaultValue={sp.q ?? ""} className="input" placeholder="Search by name, email or department" />
        </div>
        <button className="btn">Search</button>
      </form>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr><th scope="col">Person</th><th scope="col">Department</th><th scope="col" className="num">Listings</th><th scope="col" className="num">Reserved</th><th scope="col" className="num">Collected</th><th scope="col">Role</th><th scope="col" className="actions">Account</th></tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const self = u.id === me.id;
              return (
                <tr key={u.id}>
                  <td>
                    <strong>{u.full_name || "No name yet"}</strong> {self && <span className="badge badge--plain">You</span>}
                    <div className="small muted">{u.email} · joined {formatDate(u.created_at)}</div>
                  </td>
                  <td className="small">{u.department || "—"}<div className="muted">{u.year_of_study}</div></td>
                  <td className="num">{u.listings}</td>
                  <td className="num">{u.reservations}</td>
                  <td className="num">{u.collected}</td>
                  <td>{self ? <span className="small">{ROLE_LABEL[u.role]}</span> : <RoleSelect id={u.id} role={u.role} />}</td>
                  <td className="actions">
                    {self ? (
                      <span className="small muted">—</span>
                    ) : u.is_suspended ? (
                      <ActionButton action={setSuspendedAction} fields={{ id: u.id, suspended: "false" }} className="btn btn--sm">Reactivate</ActionButton>
                    ) : (
                      <ActionButton
                        action={setSuspendedAction}
                        fields={{ id: u.id, suspended: "true" }}
                        className="btn btn--sm btn--danger"
                        confirm={{ title: `Suspend ${u.full_name}?`, body: "They will be signed out of every action: no listing, reserving or collecting until reactivated.", confirmLabel: "Suspend", danger: true }}
                      >
                        Suspend
                      </ActionButton>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
