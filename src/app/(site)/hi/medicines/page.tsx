import { MedicinesPage } from "@/components/site/medicines";
import { siteMetadata } from "@/server/public/metadata";

export const generateMetadata = () => siteMetadata("hi", "medicines");

export default function Page({ searchParams }: PageProps<"/hi/medicines">) {
  return <MedicinesPage lang="hi" searchParams={searchParams} />;
}
