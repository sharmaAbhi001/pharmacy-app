import type { Metadata } from "next";
import "@fontsource-variable/anek-latin";
import "@fontsource-variable/anek-devanagari";
import { themeOf } from "@/lib/theme";
import { getSite } from "@/server/public/service";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const shop = await getSite();
  const name = shop?.name ?? "Medical store";
  return { title: { default: name, template: `%s | ${name}` }, icons: { icon: shop?.design.logo ?? "/site-icon" } };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const design = (await getSite())?.design;
  return (
    <html lang="en" style={design && (themeOf(design.color, design.accent) as React.CSSProperties)}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
