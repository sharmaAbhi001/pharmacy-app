import type { Metadata } from "next";
import "@fontsource-variable/anek-latin";
import "@fontsource-variable/anek-devanagari";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Medical store", template: "%s | Medical store" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
