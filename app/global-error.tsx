"use client";
import "./globals.css";
import { ErrorScreen } from "@/components/error-screen";

export default function GlobalError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body className="bg-stone-50">
        <ErrorScreen {...props} />
      </body>
    </html>
  );
}
