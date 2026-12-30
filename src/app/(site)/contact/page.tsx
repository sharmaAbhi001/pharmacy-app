import { ContactPage } from "@/components/site/contact";
import { siteMetadata } from "@/server/public/metadata";

export const generateMetadata = () => siteMetadata("en", "contact");

export default function Page() {
  return <ContactPage lang="en" />;
}
