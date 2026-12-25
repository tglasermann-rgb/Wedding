export interface EntryPassData {
  /** Inline SVG markup for the QR code (generated on the server); null when the event doesn't use QR check-in. */
  qr: string | null;
  names: string[];
  table: string | null;
  /** Link to the guest photo upload page, when the album is on. */
  photosUrl: string | null;
}

/** "Your entry pass": the household's QR, shown at the door for a quick check-in. Without QR it only shows the table and photos link. */
export function EntryPass({ pass }: { pass: EntryPassData }) {
  return (
    <div className="card mt-10 text-center">
      <p className="eyebrow">{pass.qr ? "Your entry pass" : "See you there"}</p>
      {pass.qr && (
        <div
          className="mx-auto mt-6 w-48 overflow-hidden rounded-2xl bg-white p-3 shadow-sm [&_svg]:h-auto [&_svg]:w-full"
          role="img"
          aria-label="QR code for check-in"
          dangerouslySetInnerHTML={{ __html: pass.qr }}
        />
      )}
      <p className="h-font mt-6 text-2xl">{pass.names.join(" · ")}</p>
      {pass.table && (
        <p className="mt-2 text-lg">
          You&rsquo;re seated at <b style={{ color: "var(--site-accent)" }}>{pass.table}</b>
        </p>
      )}
      {pass.qr && <p className="mx-auto mt-4 max-w-sm text-sm opacity-70">Show this code at the entrance for a speedy check-in. A screenshot works too.</p>}
      {pass.photosUrl && (
        <a href={pass.photosUrl} className="btn btn-ghost mt-6 inline-block">Share your photos from the day ↗</a>
      )}
    </div>
  );
}
