import type { Metadata, Viewport } from "next";
import { Fredoka, Outfit } from "next/font/google";
import "./globals.css";

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-fredoka",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Animado Pets — Assinatura para quem ama cães",
    template: "%s | Animado Pets",
  },
  description:
    "Plataforma de assinaturas de pet shop focada em cães. Produtos selecionados, entregues todo mês com amor.",
  keywords: ["pet shop", "assinatura", "cães", "dog box", "petshop online"],
  authors: [{ name: "Animado Pets" }],
  creator: "Animado Pets",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  ),
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Animado Pets",
  },
  twitter: {
    card: "summary_large_image",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#FF1D8E",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body
        className={`${fredoka.variable} ${outfit.variable} min-h-screen bg-background font-body antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
