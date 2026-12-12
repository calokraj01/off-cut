import type { Metadata } from "next";
import Link from "next/link";
import { Ban } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Account suspended" };

export default function SuspendedPage() {
  return (
    <div className="container page" style={{ maxWidth: 640 }}>
      <Ban size={28} aria-hidden="true" />
      <h1 style={{ fontSize: "var(--step-4)", margin: "12px 0" }}>Your account is suspended</h1>
      <p className="lede">You can still browse materials, but you can’t list, reserve or collect while your account is suspended.</p>
      <div className="row" style={{ marginTop: 24 }}>
        <Link href="/contact" className="btn">Contact the OFF-CUT team</Link>
        <form action={signOutAction}><button className="btn btn--ghost">Sign out</button></form>
      </div>
    </div>
  );
}
