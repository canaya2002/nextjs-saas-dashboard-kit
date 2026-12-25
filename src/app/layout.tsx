import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { WorkspaceProvider } from "@/components/workspace-context";
import "./globals.css";

export const metadata: Metadata = {
  title: "SaaS Dashboard Kit · Panel B2B con Next.js 15",
  description:
    "Plantilla modular de panel SaaS B2B con Next.js 15, TypeScript estricto, Tailwind CSS, RBAC y API Routes validadas con Zod.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body>
        <WorkspaceProvider>
          <AppShell>{children}</AppShell>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
