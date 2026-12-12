import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { StationHead } from "../Head";
import { Verifier } from "./Verifier";

export const metadata: Metadata = { title: "Verify pickup" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const token = sp.t && /^[A-Za-z0-9_-]{20,64}$/.test(sp.t) ? sp.t : undefined;
  return (
    <>
      <StationHead title="Verify a pickup">
        Scan the student’s QR code or type their short code. The reservation is checked on the server before anything is handed over.
      </StationHead>
      <Verifier initialToken={token} />
    </>
  );
}
