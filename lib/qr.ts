import "server-only";
import QRCode from "qrcode";

/** Inline SVG markup for a QR code. Server-only so the encoder never ships to the browser. */
export function qrSvg(text: string, opts: { dark?: string; light?: string; margin?: number } = {}) {
  return QRCode.toString(text, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: opts.margin ?? 1,
    color: { dark: opts.dark ?? "#2e1f3a", light: opts.light ?? "#ffffff" },
  });
}
