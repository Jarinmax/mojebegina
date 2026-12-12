import EshopFileLink from "./EshopFileLink";
import ShopLink from "./ShopLink";
import Image from "next/image";
import { Fragment, type ReactNode } from "react";
import { OPERATOR, type InfoBlock, type InfoPage } from "@/lib/eshop/infoPages";
import InfoTabs from "./InfoTabs";

// Informační stránka e-shopu (O nás, O vodě, Doprava, Obchodní podmínky, GDPR).
// Obsah: lib/eshop/infoPages.ts.

// E-mail, telefon a webové adresy v textu jako odkazy (adresa i s cestou,
// např. „www.begina.cz/gdpr/“ — tečka za koncem věty do odkazu nepatří).
const LINKABLE = /(info@begina\.cz|\+420 774 199 975|www\.[a-z0-9.-]*[a-z0-9](?:\/[a-z0-9_/-]*[a-z0-9/])?|adr\.coi\.cz)/g;

function linkHref(token: string): string {
  if (token.includes("@")) return `mailto:${token}`;
  if (token.startsWith("+")) return `tel:${token.replaceAll(" ", "")}`;
  return `https://${token}`;
}

export function linkify(text: string): ReactNode[] {
  return text.split(LINKABLE).map((part, i) =>
    i % 2 === 1 ? (
      <a
        key={i}
        href={linkHref(part)}
        className="underline underline-offset-2 whitespace-nowrap"
        {...(part.startsWith("www.") || part.startsWith("adr.") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {part}
      </a>
    ) : (
      part
    )
  );
}

/** Spodní tlačítka značkových stránek (místo kolotoče ikon, Lucie 1. 12. 2026). */
export function InfoBrandCta() {
  return (
    <div className="mt-10 rounded-2xl bg-[#FAF6EF] border border-[#EDE5D8] px-5 py-6 sm:px-8 sm:py-7 text-center">
      <p className="font-serif text-xl sm:text-2xl text-[#2A2622]">Ochutnejte Beginu</p>
      <div className="mt-4 flex flex-col sm:flex-row gap-3 justify-center">
        <ShopLink href="/kategorie/polevky" className="inline-flex items-center justify-center rounded-full bg-[#A51C1C] hover:bg-[#8A1616] px-6 py-3 text-base font-semibold text-white">
          Objednat polévky
        </ShopLink>
        <ShopLink href="/pro-kavarny" className="inline-flex items-center justify-center rounded-full border-2 border-[#A51C1C] px-6 py-3 text-base font-semibold text-[#A51C1C] hover:bg-[#FBF3E6]">
          Pro kavárny a bistra
        </ShopLink>
      </div>
    </div>
  );
}

export default function InfoPageView({ page, children }: { page: InfoPage; children?: ReactNode }) {
  const brand = !!page.brand;
  const renderBlock = (block: InfoBlock, i: number) => (
            <section
              key={block.heading ?? i}
              id={block.anchor}
              className={[
                block.anchor ? "scroll-mt-28" : "",
                brand && block.heading ? "rounded-2xl border border-[#EDE5D8] bg-white p-5 sm:p-6" : "",
                brand && !block.heading ? "text-base sm:text-lg" : "",
                // text a fotka v jednom sloupci uprostřed na všech značkových stránkách (Lucie 12. 12. 2026)
                brand && !block.heading ? "w-full max-w-xl mx-auto" : "",
              ].join(" ").trim() || undefined}
            >
              {block.heading &&
                (brand ? (
                  <h2 className="font-serif text-xl sm:text-2xl text-[#2A2622] mb-2">{block.heading}</h2>
                ) : (
                  <h2 className="font-medium text-lg text-begina-primary-900 mb-2">{block.heading}</h2>
                ))}
              {block.subheading && <h3 className="font-medium text-begina-primary-900 mb-1.5">{block.subheading}</h3>}
              {block.paragraphs?.map((text, j) => (
                <Fragment key={text}>
                  {j === 0 && block.story ? (
                    // každá věta úvodu na vlastním řádku (Lucie 12. 12. 2026)
                    <p className="mb-2 text-center text-lg sm:text-xl leading-snug text-[#2A2622]">
                      {text.split(/(?<=\.)\s+/).map((sentence) => (
                        <span key={sentence} className="block">{sentence}</span>
                      ))}
                    </p>
                  ) : (
                    // uvozovací věta před seznamem tučně, ať se seznam oddělí (Lucie 12. 12. 2026)
                    <p className={brand && !block.heading && text.endsWith(":") ? "mb-2 font-semibold text-[#2A2622]" : "mb-2"}>{linkify(text)}</p>
                  )}
                  {j === 0 && block.linkAfterFirst && (
                    <p className="mb-3">
                      <ShopLink href={block.linkAfterFirst.href} className="font-semibold text-[#2A2622] underline underline-offset-4">
                        {block.linkAfterFirst.label} →
                      </ShopLink>
                    </p>
                  )}
                  {j === 0 && block.image && (
                    <Image
                      src={block.image.src}
                      alt={block.image.alt}
                      width={block.image.width ?? 1200}
                      height={block.image.height ?? 1200}
                      sizes="(min-width: 640px) 24rem, 90vw"
                      className={brand && !block.heading ? "my-6 w-full rounded-2xl" : brand ? "my-6 w-full max-w-md mx-auto rounded-2xl" : "my-5 w-full max-w-sm mx-auto rounded-2xl"}
                    />
                  )}
                </Fragment>
              ))}
              {block.lines && (
                <p className="my-2 pl-3 border-l-2 border-neutral-200 text-neutral-600">
                  {block.lines.map((line, j) => (
                    <span key={line} className="block">
                      {j === 0 ? <strong className="font-medium text-begina-primary-900">{line}</strong> : linkify(line)}
                    </span>
                  ))}
                </p>
              )}
              {block.rows && block.rowsHeader && (
                <table className="w-full max-w-md my-3 text-sm sm:text-base tabular-nums border border-neutral-200 rounded-xl overflow-hidden border-separate border-spacing-0">
                  <thead>
                    <tr className={brand ? "bg-[#F4EEE2] text-[#2A2622]" : "bg-begina-primary-900/5 text-begina-primary-900"}>
                      <th scope="col" className="text-left font-medium px-4 py-2">{block.rowsHeader[0]}</th>
                      <th scope="col" className="text-right font-medium px-4 py-2">{block.rowsHeader[1]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map(([left, right], j) => (
                      <tr key={left} className={j % 2 === 1 ? "bg-neutral-50" : "bg-white"}>
                        <th scope="row" className="text-left align-middle leading-normal font-normal px-4 py-1.5 border-t border-neutral-100">{left}</th>
                        <td className="text-right align-middle leading-normal font-medium text-begina-primary-900 whitespace-nowrap px-4 py-1.5 border-t border-neutral-100">{right}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {block.rows && !block.rowsHeader && (
                <table className="w-full my-1 border-separate border-spacing-y-1">
                  <tbody>
                    {block.rows.map(([left, right]) => (
                      <tr key={left} className="bg-neutral-50">
                        <th scope="row" className="text-left font-normal px-3 py-2 rounded-l-lg">{left}</th>
                        <td className="font-medium text-begina-primary-900 px-3 py-2 rounded-r-lg">{right}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {block.items &&
                (block.heading?.startsWith("Příloha:") ? (
                  <div className="border border-neutral-300 rounded-2xl p-4 sm:p-6 flex flex-col gap-4 break-inside-avoid">
                    {block.items.map((item) => (
                      <div key={item}>
                        <p>{linkify(item)}</p>
                        {item.endsWith(":") && (
                          <span aria-hidden="true" className="block h-7 border-b border-dotted border-neutral-400" />
                        )}
                      </div>
                    ))}
                  </div>
                ) : block.itemStyle === "check" ? (
                  <ul className="flex flex-col gap-1.5">
                    {block.items.map((item) => (
                      <li key={item}>✔ {linkify(item)}</li>
                    ))}
                  </ul>
                ) : (
                  <ul className="flex flex-col gap-2 list-disc pl-5">
                    {block.items.map((item) => (
                      <li key={item}>{linkify(item)}</li>
                    ))}
                  </ul>
                ))}
              {block.points && (
                <ol className="flex flex-col gap-2.5 list-decimal pl-6 marker:text-neutral-500">
                  {block.points.map((point) => (
                    <li key={point.text} className="pl-1">
                      {linkify(point.text)}
                      {point.lines && (
                        <p className="my-2 pl-3 border-l-2 border-neutral-200 text-neutral-600">
                          {point.lines.map((line, j) => (
                            <span key={line} className="block">
                              {j === 0 ? <strong className="font-medium text-begina-primary-900">{line}</strong> : linkify(line)}
                            </span>
                          ))}
                        </p>
                      )}
                      {point.items && (
                        <ul className="mt-1.5 flex flex-col gap-1 list-disc pl-5">
                          {point.items.map((item) => (
                            <li key={item}>{linkify(item)}</li>
                          ))}
                        </ul>
                      )}
                      {point.after && <p className="mt-1">{linkify(point.after)}</p>}
                    </li>
                  ))}
                </ol>
              )}
              {block.afterParagraphs?.map((text, j, all) => (
                <p key={text} className={block.story && j === all.length - 1 && all.length > 1 ? "mt-6 text-center font-serif italic text-neutral-500" : "mt-2"}>
                  {linkify(text)}
                </p>
              ))}
            </section>
  );

  return (
    <>
    {brand && (
      // béžový rámeček značky jen v šířce obsahu, ne přes celou obrazovku (Lucie 12. 12. 2026)
      <header className={`${page.blocks?.every((b) => !b.heading) ? "max-w-[38rem]" : "max-w-3xl"} mx-auto px-4 pt-6 sm:pt-8`}>
        <div className="rounded-2xl bg-[#FAF6EF] border border-[#EDE5D8] px-4 py-5 sm:py-6 text-center">
          <h1 className="font-serif text-3xl sm:text-4xl leading-tight text-[#2A2622] text-balance">{page.title}</h1>
          {page.lead && <p className="mt-2 text-base sm:text-lg text-neutral-600 text-balance">{page.lead}</p>}
        </div>
      </header>
    )}
    <article className={brand ? "max-w-3xl mx-auto px-4 pt-6 pb-8 sm:pt-8 sm:pb-10" : "max-w-3xl mx-auto px-4 py-8 sm:py-10"}>
      {!brand && <h1 className="text-2xl leading-tight font-semibold tracking-tight text-balance">{page.title}</h1>}
      {!brand && page.subtitle && <p className="mt-1 text-sm text-neutral-500">{page.subtitle}</p>}
      {page.download && (
        <p className="mt-3 text-sm">
          <EshopFileLink href={page.download.path} className="underline underline-offset-2">
            {page.download.label}
          </EshopFileLink>
        </p>
      )}
      {page.secondaryDownload && (
        <p className="mt-1.5 text-sm">
          <EshopFileLink href={page.secondaryDownload.path} className="font-medium underline underline-offset-2">
            {page.secondaryDownload.label}
          </EshopFileLink>
        </p>
      )}

      {page.blocks ? (
        <div className={brand ? "flex flex-col gap-5 text-neutral-700 leading-relaxed" : "mt-6 flex flex-col gap-6 text-neutral-700 leading-relaxed"}>
          {page.tabs
            ? (
                <InfoTabs
                  tabs={page.tabs.map((tab) => ({
                    id: tab.id,
                    label: tab.label,
                    content: <div className="flex flex-col gap-6">{page.blocks!.filter((block) => block.tab === tab.id).map(renderBlock)}</div>,
                  }))}
                />
              )
            : page.blocks.map(renderBlock)}
          {page.pendingNote && <p className="text-sm text-neutral-500">{page.pendingNote}</p>}
        </div>
      ) : (
        <div className="mt-6 border border-neutral-200 rounded-2xl p-5 text-neutral-700">
          <p className="font-medium text-begina-primary-900 mb-2">Text připravujeme.</p>
          <p className="text-sm">
            Do té doby nám napište na{" "}
            <a href={`mailto:${OPERATOR.email}`} className="underline underline-offset-2">
              {OPERATOR.email}
            </a>{" "}
            nebo zavolejte na{" "}
            <a href={OPERATOR.phoneHref} className="underline underline-offset-2 whitespace-nowrap">
              {OPERATOR.phone}
            </a>
            .
          </p>
        </div>
      )}

      {children}

      {!page.hideOperatorLine && (
        <p className="mt-8 text-sm text-neutral-500">
          Provozovatel: {OPERATOR.name}, sídlo {OPERATOR.address}, IČO {OPERATOR.ico}
        </p>
      )}
      {brand ? (
        <InfoBrandCta />
      ) : (
        <ShopLink href="/" className="mt-4 inline-block text-sm font-medium underline underline-offset-2">
          Zpět do e-shopu
        </ShopLink>
      )}
    </article>
    </>
  );
}
