import Link from "@/components/language/link";
import { AppImage } from "@/components/ui/app-image";
import { ScrollRail } from "@/components/store/scroll-rail";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { type Locale } from "@/config/i18n.config";
import { type HomeFromInstagramItem } from "@/lib/site-config/home-page-config";

interface HomeFromInstagramProps {
  locale: Locale;
  className?: string;
  title?: string;
  items?: HomeFromInstagramItem[];
}

function buildHref(locale: Locale, href: string): string {
  if (!href) return `/${locale}`;
  if (href.startsWith("http://") || href.startsWith("https://")) return href;
  if (href.startsWith(`/${locale}/`) || href === `/${locale}`) return href;
  return `/${locale}${href.startsWith("/") ? href : `/${href}`}`;
}

function isExternalHref(href: string): boolean {
  return href.startsWith("http://") || href.startsWith("https://");
}

export function HomeFromInstagram({
  locale,
  className,
  title,
  items,
}: HomeFromInstagramProps) {
  const sourceItems = items && items.length > 0 ? items : Array.from({ length: 5 }, () => ({ imageSrc: "", href: "" }));

  return (
    <section className={cn("py-5 lg:py-8", className)}>
      <div className="container mx-auto px-4">
        <h2 className="text-[length:var(--sec-title,1.125rem)] font-bold tracking-tight sm:text-[length:var(--sec-title-lg,1.5rem)]">
          {title || "From Instagram"}
        </h2>
        {/* Five squares in two columns leave a lone tile on a third row, which
            reads as a failed load rather than a design — and any other count
            leaves its own hole, since the strip's length is the merchant's.
            Below md it is a rail instead: no orphan at any count, a third of
            the height, and the fade says it continues. The designed
            five-across returns at md, where five tiles fit exactly. */}
        <ScrollRail className="mt-4 flex snap-x snap-mandatory gap-3 scroll-px-4 pb-2 [-ms-overflow-style:none] [scrollbar-width:none] md:grid md:grid-cols-5 md:gap-4 md:overflow-x-visible md:pb-0 [&::-webkit-scrollbar]:hidden">
          {sourceItems.map((item, index) => {
            const href = buildHref(locale, item.href);
            const external = isExternalHref(item.href);

            return (
              <Link
                key={index}
                href={href}
                {...(external
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                className="group relative isolate flex w-[46%] shrink-0 snap-center flex-col overflow-hidden rounded-xl border border-border/40 bg-card p-1.5 shadow-xs transition-all duration-300 hover:shadow-md sm:w-[32%] sm:snap-start md:w-auto"
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-muted">
                  {item.imageSrc ? (
                    <AppImage
                      src={item.imageSrc}
                      alt=""
                      fill
                      sizes="(max-width: 767px) 46vw, 20vw"
                      className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                      aria-hidden="true"
                    />
                  ) : (
                    <div className="absolute inset-0 grid place-items-center bg-muted/60">
                      <ImageOff className="h-7 w-7 text-muted-foreground/40" />
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </ScrollRail>
      </div>
    </section>
  );
}
