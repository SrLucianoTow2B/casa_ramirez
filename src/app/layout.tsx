import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Casa Ramirez | POS & Gestión Polirrubro",
  description:
    "Sistema de Punto de Venta, Inventario y Administración para Limpieza, Ferretería y Librería.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
