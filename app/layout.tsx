import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FairHire Analytics • Hiring outcomes audit",
  description: "A hiring outcomes audit demo for the FairHire PoME research project.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
