import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Celebrate — Gather everyone you love", template: "%s · Celebrate" },
  description: "A beautiful website for your celebration, personal RSVPs for every household, WhatsApp and email invitations, and one calm dashboard for it all.",
  applicationName: "Celebrate",
  appleWebApp: { capable: true, title: "Celebrate", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icons/favicon-16.png", type: "image/png", sizes: "16x16" },
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    shortcut: "/favicon.ico",
    apple: "/icons/apple-touch-icon.png",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#faf5ef", viewportFit: "cover" };

// Brand fonts. Event websites load their own template fonts (lib/site/templates.ts).
const FONTS =
  "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=Figtree:wght@400;500;600;700&family=Cormorant+Garamond:wght@400;500;600&display=swap";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={FONTS} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
