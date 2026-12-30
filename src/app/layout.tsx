import type { Metadata } from "next";
import { Onest } from "next/font/google";
import "./globals.css";

const ui = Onest({ subsets: ["cyrillic", "latin"], variable: "--font-ui" });

export const metadata: Metadata = {
  title: "Право на праці — асистент із трудового законодавства",
  description: "RAG-асистент з пошуку норм трудового законодавства України та посиланнями на первинні джерела",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uk" className={`h-full antialiased ${ui.variable}`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
