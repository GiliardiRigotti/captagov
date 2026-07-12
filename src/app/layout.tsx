import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "CaptaGov", template: "%s | CaptaGov" },
  description: "Inteligência responsável para captação de recursos públicos.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
