import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/roles";
import { formatDate } from "@/lib/format";
import { ProfileForm } from "./ProfileForm";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser("/profile");
  const sp = await searchParams;
  const setup = sp.setup === "1";
  return (
    <div className="container page" style={{ maxWidth: 820 }}>
      <header className="page-head">
        <div>
          <p className="eyebrow">{setup ? "One more step" : "Your account"}</p>
          <h1>{setup ? "Finish your profile" : "Profile"}</h1>
          <p>Your department helps others know where materials are coming from. Other students only see your first name, last initial and department.</p>
        </div>
      </header>
      <div className="split">
        <section className="panel">
          <ProfileForm
            next={setup ? "/dashboard" : ""}
            values={{ full_name: user.full_name, department: user.department, year_of_study: user.year_of_study }}
          />
        </section>
        <aside className="panel">
          <dl className="spec-table">
            <dt>Email</dt>
            <dd style={{ overflowWrap: "anywhere" }}>{user.email}</dd>
            <dt>Role</dt>
            <dd>{ROLE_LABEL[user.role]}</dd>
            <dt>Joined</dt>
            <dd>{formatDate(user.created_at)}</dd>
          </dl>
          <Link href="/reset-password" className="btn btn--quiet btn--block" style={{ marginTop: 16 }}>Change password</Link>
        </aside>
      </div>
    </div>
  );
}
