import { ContactPage } from "@/components/site/contact";
import { siteMetadata } from "@/server/public/metadata";

export const generateMetadata = () => siteMetadata("hi", "contact");

export default function Page() {
  return <ContactPage lang="hi" />;
}
