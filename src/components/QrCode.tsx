import QRCode from "qrcode";

/** Server-rendered QR code (SVG). The payload is an opaque token URL — no personal data. */
export async function QrCode({ value, label }: { value: string; label: string }) {
  const svg = await QRCode.toString(value, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#1b1a17", light: "#ffffff" } });
  return <div className="pass__qr" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />;
}
