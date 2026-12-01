import type { Metadata } from "next";
import { pageShareMeta } from "@/lib/eshop/shareMeta";
import { INFO_PAGES } from "@/lib/eshop/infoPages";
import { InfoBrandCta } from "@/components/eshop/InfoPageView";

const page = INFO_PAGES.partner;

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  alternates: { canonical: page.path },
  ...pageShareMeta(page.title, page.description, page.path),
};

// Vlastní rozložení (14. 11. 2026, Lucie): úrovně a pod nimi podmínky, kompaktně.
// 1. 12. 2026 (Lucie): značkový vzhled jako ostatní info stránky — krémový pruh,
// patkové nadpisy, karty, dole tlačítka. Texty v lib/eshop/infoPages.ts (INFO_PAGES.partner).
export default function Page() {
  const [benefits, tiers, conditions, shipping] = page.blocks ?? [];
  return (
    <>
      <header className="bg-[#FAF6EF] border-b border-[#EDE5D8]">
        <div className="max-w-3xl mx-auto px-4 py-10 sm:py-14 text-center">
          <h1 className="font-serif text-3xl sm:text-4xl leading-tight text-[#2A2622]">{page.title}</h1>
          {page.subtitle && <p className="mt-3 text-base sm:text-lg text-neutral-600">{page.subtitle}</p>}
          <ul className="mt-4 flex flex-col sm:flex-row sm:flex-wrap sm:justify-center gap-x-6 gap-y-1 text-[#2A2622]">
            {benefits?.items?.map((item) => (
              <li key={item}>
                <span className="text-[#A51C1C] font-semibold mr-1" aria-hidden="true">✓</span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </header>
      <article className="max-w-3xl mx-auto px-4 py-8 sm:py-10 text-neutral-700 leading-relaxed flex flex-col gap-5">
        <section className="rounded-2xl border border-[#EDE5D8] bg-white p-5 sm:p-6">
          <h2 className="font-serif text-xl sm:text-2xl text-[#2A2622] mb-3">{tiers?.heading}</h2>
          <table className="w-full border-separate border-spacing-y-1 tabular-nums">
            <tbody>
              {tiers?.rows?.map(([left, right]) => (
                <tr key={left} className="bg-[#FAF6EF]">
                  <th scope="row" className="text-left font-normal px-4 py-2 rounded-l-lg">{left}</th>
                  <td className="text-right font-semibold text-[#2A2622] px-4 py-2 rounded-r-lg">{right}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="rounded-2xl border border-[#EDE5D8] bg-white p-5 sm:p-6">
          <h2 className="font-serif text-xl sm:text-2xl text-[#2A2622] mb-3">{conditions?.heading}</h2>
          <ul className="flex flex-col gap-1.5 list-disc pl-5 leading-snug">
            {conditions?.items?.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <p className="mt-4 text-sm text-neutral-600">
            <strong className="font-semibold text-[#2A2622]">{shipping?.heading}:</strong> {shipping?.paragraphs?.[0]}{" "}
            {shipping?.afterParagraphs?.[0]}
          </p>
        </section>
        <InfoBrandCta />
      </article>
    </>
  );
}
