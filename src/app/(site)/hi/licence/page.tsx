import { LicencePage } from "@/components/site/licence";
import { siteMetadata } from "@/server/public/metadata";

export const generateMetadata = () => siteMetadata("hi", "licence");

export default function Page() {
  return <LicencePage lang="hi" />;
}
