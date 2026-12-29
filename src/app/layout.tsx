import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Асистент з трудового законодавства",
  description: "Відповіді на питання про працю з посиланням на статтю закону",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uk" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
