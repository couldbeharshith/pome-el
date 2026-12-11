import type { Metadata } from "next";
import "./globals.css";
import AppNav from "./app-nav";

export const metadata: Metadata = {
  title: { default: "FairHire Analytics", template: "%s | FairHire Analytics" },
  description: "Audit hiring outcomes, track applications, and study transparency in AI-assisted recruitment.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><a href="#main-content" className="skip-link">Skip to content</a><AppNav />{children}</body></html>;
}
