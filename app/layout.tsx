import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Croissance Instagram",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr">
      <body className="bg-white text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
