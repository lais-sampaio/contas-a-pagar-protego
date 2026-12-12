import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Contas a Pagar",
  description: "Gestão de boletos e vencimentos",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
