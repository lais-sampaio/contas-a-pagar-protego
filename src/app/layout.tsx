import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PAGAMENTOS PROTEGO",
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
