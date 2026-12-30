import { PrivacyPage } from "@/components/site/privacy";
import { siteMetadata } from "@/server/public/metadata";

export const generateMetadata = () => siteMetadata("hi", "privacy");

export default function Page() {
  return <PrivacyPage lang="hi" />;
}
