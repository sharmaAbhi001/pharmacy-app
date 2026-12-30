import { MedicinesPage } from "@/components/site/medicines";
import { siteMetadata } from "@/server/public/metadata";

export const generateMetadata = () => siteMetadata("en", "medicines");

export default function Page({ searchParams }: PageProps<"/medicines">) {
  return <MedicinesPage lang="en" searchParams={searchParams} />;
}
