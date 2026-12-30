import { HomePage } from "@/components/site/home";
import { siteMetadata } from "@/server/public/metadata";

export const generateMetadata = () => siteMetadata("en", "");

export default function Page() {
  return <HomePage lang="en" />;
}
