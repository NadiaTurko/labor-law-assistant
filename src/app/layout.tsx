import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Право на праці — асистент із трудового законодавства",
  description: "RAG-асистент з пошуку норм трудового законодавства України та посиланнями на первинні джерела",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uk" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
