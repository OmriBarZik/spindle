import type { Metadata } from "next";
import { CustomScreenClient } from "@/components/LazyScreens";
import { Header } from "@/components/site/Header";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.customTitle };
}

export default async function CustomPage() {
  const { t } = await getI18n();
  return (
    <>
      <Header title={t.custom.name} path="/custom" />
      <CustomScreenClient />
    </>
  );
}
