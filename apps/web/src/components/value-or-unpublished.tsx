import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export function ValueOrUnpublished({
  value,
  className,
  dir,
}: {
  value: string | null | undefined;
  className?: string;
  dir?: "ltr" | "rtl" | "auto";
}) {
  const t = useTranslations("common");
  if (!value) {
    return (
      <span dir={dir} className={cn("italic text-muted", className)}>
        {t("notPublished")}
      </span>
    );
  }
  return (
    <span dir={dir} className={className}>
      {value}
    </span>
  );
}
