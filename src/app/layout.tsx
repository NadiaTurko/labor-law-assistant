import type { Metadata } from "next";
import { Fira_Sans, Fira_Sans_Extra_Condensed } from "next/font/google";
import "./globals.css";

const text = Fira_Sans({
  subsets: ["cyrillic", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-text",
});
const display = Fira_Sans_Extra_Condensed({
  subsets: ["cyrillic", "latin"],
  weight: "800",
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "Право на праці — асистент із трудового законодавства",
  description: "RAG-асистент з пошуку норм трудового законодавства України та посиланнями на первинні джерела",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uk" className={`h-full antialiased ${text.variable} ${display.variable}`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
