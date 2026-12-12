"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, startTransition } from "react";
import { Camera, CameraOff, Check, MapPin, PackageCheck } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { Alert } from "@/components/Feedback";
import { ReservationStatusBadge, SampleBadge } from "@/components/Status";
import { MaterialImage } from "@/components/Swatch";
import { completePickupAction, lookupPickupAction, markReadyAction, type LookupState } from "@/app/actions/reservations";
import { catalogueRef, formatDateTime, plural } from "@/lib/format";

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/** Pull the opaque token out of a scanned pickup URL, or treat the text as a short code. */
function parseScan(text: string): { token?: string; code?: string } {
  try {
    const u = new URL(text);
    const t = u.searchParams.get("t");
    if (t) return { token: t };
  } catch {
    /* not a URL */
  }
  return { code: text };
}

export function Verifier({ initialToken }: { initialToken?: string }) {
  const [state, action, pending] = useActionState<LookupState, FormData>(lookupPickupAction, {});
  const [scanning, setScanning] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const ranInitial = useRef(false);

  function submit(by: { token?: string; code?: string }) {
    const fd = new FormData();
    if (by.token) fd.set("token", by.token);
    if (by.code) fd.set("code", by.code);
    setDone(false);
    startTransition(() => action(fd));
  }

  useEffect(() => {
    if (initialToken && !ranInitial.current) {
      ranInitial.current = true;
      submit({ token: initialToken });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialToken]);

  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setScanning(false);
  }
  useEffect(() => stop, []);

  async function start() {
    setCamError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError("This browser can’t use the camera. Enter the short code instead.");
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      stream.current = s;
      setScanning(true);
      requestAnimationFrame(() => loop(s));
    } catch {
      setCamError("Camera access was blocked or isn’t available. Enter the short code instead.");
    }
  }

  async function loop(s: MediaStream) {
    const v = video.current;
    if (!v) return;
    v.srcObject = s;
    await v.play().catch(() => undefined);
    const W = window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector };
    const native = W.BarcodeDetector ? new W.BarcodeDetector({ formats: ["qr_code"] }) : null;
    const jsQR = native ? null : (await import("jsqr")).default;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const tick = async () => {
      if (!stream.current || !v.videoWidth) {
        if (stream.current) requestAnimationFrame(tick);
        return;
      }
      let text: string | null = null;
      if (native) {
        const found = await native.detect(v).catch(() => []);
        text = found[0]?.rawValue ?? null;
      } else if (jsQR && ctx) {
        canvas.width = v.videoWidth;
        canvas.height = v.videoHeight;
        ctx.drawImage(v, 0, 0);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        text = jsQR(img.data, img.width, img.height)?.data ?? null;
      }
      if (text) {
        stop();
        submit(parseScan(text));
        return;
      }
      setTimeout(() => requestAnimationFrame(tick), 180);
    };
    requestAnimationFrame(tick);
  }

  const r = state.reservation;
  const collectable = r && (r.status === "confirmed" || r.status === "ready_for_pickup");

  return (
    <div className="grid-2" style={{ alignItems: "start" }}>
      <section className="panel stack" style={{ ["--gap" as string]: "18px" }} aria-labelledby="scan-h">
        <h2 id="scan-h" className="h3">1 · Scan or enter code</h2>
        {scanning ? (
          <div className="stack">
            <div className="scanner">
              <video ref={video} muted playsInline aria-label="Camera preview" />
              <div className="scanner__frame" aria-hidden="true" />
            </div>
            <button type="button" className="btn btn--quiet" onClick={stop}><CameraOff aria-hidden="true" /> Stop camera</button>
          </div>
        ) : (
          <button type="button" className="btn btn--mat btn--lg" onClick={start}><Camera aria-hidden="true" /> Scan QR code</button>
        )}
        {camError && <Alert tone="warn">{camError}</Alert>}

        <form
          className="stack"
          style={{ ["--gap" as string]: "10px" }}
          onSubmit={(e) => {
            e.preventDefault();
            const code = new FormData(e.currentTarget).get("code");
            submit({ code: String(code ?? "") });
          }}
        >
          <label htmlFor="code" className="label">Or type the short code</label>
          <input id="code" name="code" className="input code-input" placeholder="OC-XXXXXX" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={10} />
          <button className="btn btn--lg" disabled={pending}>{pending ? <><span className="spinner" aria-hidden="true" /> Checking…</> : "Check code"}</button>
        </form>
      </section>

      <section className="panel stack" aria-labelledby="res-h" aria-live="polite" style={{ ["--gap" as string]: "16px", borderColor: collectable ? "var(--mat)" : undefined }}>
        <h2 id="res-h" className="h3">2 · Check & hand over</h2>
        {state.error && <Alert tone="error">{state.error}</Alert>}
        {!r && !state.error && <p className="muted small">The reservation will appear here once a code is checked.</p>}
        {r && (
          <>
            {done ? (
              <Alert tone="success"><strong>Handover complete.</strong> The reservation is now collected.</Alert>
            ) : collectable ? (
              <Alert tone="success"><strong>Valid pickup.</strong> Check the material and quantity below, then hand it over.</Alert>
            ) : (
              <Alert tone="error">
                This reservation is <strong>{r.status.replace(/_/g, " ")}</strong> — do not hand anything over.
                {r.status === "pending" && " It hasn’t been confirmed yet."}
                {r.status === "collected" && ` It was collected ${formatDateTime(r.collected_at)}.`}
              </Alert>
            )}
            <div className="row" style={{ gap: 14, alignItems: "flex-start", flexWrap: "nowrap" }}>
              <div className="thumb" style={{ width: 96, height: 72, flex: "none", border: "1px solid var(--line)", borderRadius: 3, overflow: "hidden" }}>
                <MaterialImage images={r.material?.images ?? []} category={r.material?.category ?? "other"} alt="" />
              </div>
              <div>
                <strong style={{ fontSize: "1.1rem" }}>{r.material?.name}</strong>
                <div className="row" style={{ gap: 6, marginTop: 4 }}><ReservationStatusBadge status={r.status} />{r.material?.is_sample && <SampleBadge />}</div>
              </div>
            </div>
            <dl className="spec-table">
              <dt>Hand over</dt><dd style={{ fontSize: "1.2rem" }}><strong>{r.quantity} {plural(r.quantity, r.material?.unit ?? "")}</strong></dd>
              <dt>Shelf</dt><dd className="mono">{r.material?.storage_location ?? "Not recorded"}</dd>
              <dt>Location</dt><dd className="row" style={{ gap: 6 }}><MapPin size={14} aria-hidden="true" />{r.material?.pickup_location?.name}</dd>
              <dt>Student</dt><dd>{r.requester?.display_name}</dd>
              <dt>Reference</dt><dd className="mono">{catalogueRef(r.id, "RES")}</dd>
              <dt>Deadline</dt><dd>{formatDateTime(r.pickup_deadline)}</dd>
            </dl>
            {collectable && !done && (
              <div className="row" style={{ gap: 8 }}>
                <ActionButton
                  action={async (fd) => {
                    const res = await completePickupAction(fd);
                    if (res.ok) setDone(true);
                    return res;
                  }}
                  fields={{ id: r.id, material_id: r.material_id }}
                  className="btn btn--mat btn--lg"
                  pendingLabel="Completing…"
                >
                  <PackageCheck aria-hidden="true" /> Confirm handover
                </ActionButton>
                {r.status === "confirmed" && (
                  <ActionButton action={markReadyAction} fields={{ id: r.id }} className="btn btn--quiet btn--lg">
                    <Check aria-hidden="true" /> Mark ready only
                  </ActionButton>
                )}
              </div>
            )}
            <Link href={`/reservations/${r.id}`} className="small link">Open full reservation</Link>
          </>
        )}
      </section>
    </div>
  );
}
