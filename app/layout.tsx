import type { Metadata } from "next";
import { Inter, Newsreader } from "next/font/google";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-inter" });
// opsz : la graisse et le contraste s'adaptent à la taille du titre.
const serif = Newsreader({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-newsreader",
});

export const metadata: Metadata = {
  title: "Croissance Instagram",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${sans.variable} ${serif.variable}`}>
      <body className="bg-canvas tracking-[-0.011em] text-neutral-950 antialiased">
        {children}
      </body>
    </html>
  );
}
