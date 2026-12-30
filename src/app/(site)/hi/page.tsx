import { HomePage } from "@/components/site/home";
import { siteMetadata } from "@/server/public/metadata";

export const generateMetadata = () => siteMetadata("hi", "");

export default function Page() {
  return <HomePage lang="hi" />;
}
