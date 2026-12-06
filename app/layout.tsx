import type { Metadata } from "next";
import AppShell from "./components/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "TAMM AI Desk (Demo)",
  description: "Dubai real estate AI demo - extraction, qualification, matching, outreach",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" dir="ltr" className="h-full" data-scroll-behavior="smooth">
      <body className="h-full"><AppShell>{children}</AppShell></body>
    </html>
  );
}
