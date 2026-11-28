import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminConsole } from "@/components/admin-console";
import { isAdminSession } from "@/lib/admin-auth";
import { adminEnabled } from "@/lib/admin-auth-core";

type Props = { params: Promise<{ locale: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin" });
  return {
    title: t("title"),
    robots: { index: false, follow: false },
  };
}

export default async function AdminPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const authed = await isAdminSession();
  return <AdminConsole authed={authed} enabled={adminEnabled()} />;
}
