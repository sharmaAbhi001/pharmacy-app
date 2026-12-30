import type { Metadata } from "next";
import QRCode from "qrcode";
import { Suspense } from "react";
import { OwnerOnly } from "@/components/admin/page-body";
import { PrintButton } from "@/components/admin/print-button";
import { requireUser } from "@/server/auth/current-user";
import { getShop } from "@/server/shop/service";
import { siteUrl } from "@/server/site-url";

export const metadata: Metadata = { title: "Counter poster" };

export default function PosterPage() {
  return (
    <Suspense fallback={<p className="p-6">Loading</p>}>
      <Poster />
    </Suspense>
  );
}

async function Poster() {
  const user = await requireUser();
  if (user.role !== "OWNER") return <main className="p-6"><OwnerOnly /></main>;
  const url = siteUrl();
  if (!url) {
    return (
      <main className="mx-auto max-w-xl p-6 py-16">
        <h1 className="text-3xl font-bold">Add your website address first</h1>
        <p className="mt-3 text-lg">Set SITE_URL in the settings of your hosting, such as https://yourshop.in, and start the app again. The QR code needs this address.</p>
      </main>
    );
  }
  const shop = await getShop(user);
  const qr = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#12332a" } });
  return (
    <main className="mx-auto max-w-[620px] p-6 print:max-w-none print:p-0">
      <style>{"@page { size: A4; margin: 14mm } @media print { * { print-color-adjust: exact; -webkit-print-color-adjust: exact } }"}</style>
      <PrintButton label="Print poster" />
      <div className="border border-edge text-center">
        <h1 className="bg-leaf px-8 py-9 text-[44px] leading-tight font-bold text-white">Scan to see our medicines and licence</h1>
        <div className="px-8 py-10">
          <div role="img" aria-label={`QR code for ${url}`} className="mx-auto w-72" dangerouslySetInnerHTML={{ __html: qr }} />
          <p lang="hi" className="mt-8 text-[28px] leading-snug font-semibold">दवाएं और लाइसेंस देखने के लिए स्कैन करें</p>
          <p className="mt-5 text-3xl font-bold break-all">{url.replace(/^https?:\/\//, "")}</p>
          <p className="mt-3 text-xl">{shop.name}</p>
        </div>
      </div>
    </main>
  );
}
