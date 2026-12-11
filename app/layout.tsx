import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";
import "@/components/ui/system.css";

export const metadata: Metadata = {
  title: "Bend Time Journal — Make every trade a case study",
  description:
    "A focused forex trading journal for logging trades, reviewing performance, and keeping risk limits in view.",
  openGraph: {
    title: "Bend Time Journal",
    description: "Bend time back. Review every trade like a case study.",
    type: "website",
    siteName: "Bend Time Journal",
  },
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="dark">
      <body><Toaster position="top-right" richColors closeButton />{children}</body>
    </html>
  );
}
