import type { Metadata } from "next";
import { PageBody } from "@/components/admin/page-body";
import { LinkButton } from "@/components/ui/button";
import { requireUser } from "@/server/auth/current-user";
import { getShop } from "@/server/shop/service";
import { PasswordForm } from "./password-form";
import { WebsiteForm } from "./website-form";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <PageBody title="Settings">
      <Settings />
    </PageBody>
  );
}

async function Settings() {
  const user = await requireUser();
  const shop = user.role === "OWNER" ? await getShop(user) : null;
  return (
    <div className="flex max-w-xl flex-col gap-10">
      {shop && (
        <>
          <section>
            <h2 className="mb-2 text-2xl font-bold">What customers see on the website</h2>
            <WebsiteForm shop={shop} />
          </section>
          <section>
            <h2 className="text-2xl font-bold">Counter poster</h2>
            <p className="mt-1 mb-4 text-muted">A QR code that opens your website. Print it on A4 and place it at the billing counter.</p>
            <LinkButton look="secondary" href="/admin/poster" target="_blank" prefetch={false}>
              Open poster
            </LinkButton>
          </section>
        </>
      )}
      <section>
        <h2 className="text-2xl font-bold">Change password</h2>
        <p className="mt-1 mb-5 text-muted">
          You sign in as {user.email}. Changing the password signs you out on other devices.
        </p>
        <PasswordForm />
      </section>
    </div>
  );
}
