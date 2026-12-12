import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LocaleSwitcher } from "./locale-switcher";

const links = [
  { key: "home", href: "/" },
  { key: "sittings", href: "/sittings" },
  { key: "questions", href: "/questions" },
  { key: "bills", href: "/bills" },
  { key: "reports", href: "/reports" },
  { key: "gazette", href: "/gazette" },
  { key: "guide", href: "/guide" },
  { key: "search", href: "/search" },
] as const;

export function SiteHeader() {
  const t = useTranslations("nav");
  return (
    <header className="border-b border-line bg-white/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-mint text-lg font-black text-white">
            ب
          </span>
          <span>
            <span className="block text-lg font-black leading-none">برلماني</span>
            <span className="block text-xs text-muted">Barlamane Hub</span>
          </span>
        </Link>
        <nav aria-label={t("home")} className="order-3 w-full md:order-none md:w-auto">
          <ul className="flex flex-wrap gap-1 text-sm font-semibold">
            {links.map((link) => (
              <li key={link.key}>
                <Link
                  href={link.href}
                  className="block rounded-lg px-3 py-2 text-ink hover:bg-mint-soft hover:text-mint"
                >
                  {t(link.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <LocaleSwitcher />
      </div>
    </header>
  );
}
