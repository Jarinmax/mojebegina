import { applyFuelSurchargeFromDb } from "@/lib/eshop/fuelSurchargeServer";
import type { Metadata } from "next";
import { Fragment } from "react";
import { pageShareMeta } from "@/lib/eshop/shareMeta";
import InfoPageView, { linkify } from "@/components/eshop/InfoPageView";
import ShopLink from "@/components/eshop/ShopLink";
import { FAQ_GROUPS, FAQ_ITEMS, FAQ_PAGE } from "@/lib/eshop/faq";
import { withSoupPackLead } from "@/lib/eshop/soupPackFaq";
import { loadSoupPackOffer } from "@/lib/eshop/soupPackOfferServer";
import { faqJsonLd, jsonLd } from "@/lib/eshop/seo";

// Časté otázky (Lucie 20. 11. 2026) — texty a strukturovaná data FAQPage z lib/eshop/faq.ts.
// 1. 12. 2026 (Lucie): značkový vzhled, otázky ve skupinách jako rozklikávací seznam.
export const metadata: Metadata = {
  title: FAQ_PAGE.title,
  description: FAQ_PAGE.description,
  alternates: { canonical: FAQ_PAGE.path },
  ...pageShareMeta(FAQ_PAGE.title, FAQ_PAGE.description, FAQ_PAGE.path),
};

export default async function Page() {
  await applyFuelSurchargeFromDb();
  // ochutnávka polévek na začátek odpovědi o ochutnávce, ceny z katalogu a dopravy (24. 11. 2026)
  const items = withSoupPackLead(FAQ_ITEMS, await loadSoupPackOffer());
  const page = { ...FAQ_PAGE, blocks: [] };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqJsonLd(items)) }} />
      <InfoPageView page={page}>
        <div className="flex flex-col gap-8">
          {FAQ_GROUPS.map((group) => {
            const inGroup = items.filter((item) => item.group === group);
            if (inGroup.length === 0) return null;
            return (
              <section key={group}>
                <h2 className="font-serif text-xl sm:text-2xl text-[#2A2622] mb-3">{group}</h2>
                <div className="flex flex-col gap-2">
                  {inGroup.map((item) => (
                    <details key={item.question} className="group rounded-2xl border border-[#EDE5D8] bg-white open:bg-[#FAF6EF]">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-semibold text-[#2A2622] [&::-webkit-details-marker]:hidden">
                        <span>{item.question}</span>
                        <span aria-hidden="true" className="text-2xl leading-none text-[#A51C1C] transition-transform group-open:rotate-45">+</span>
                      </summary>
                      <div className="px-5 pb-5 text-neutral-700 leading-relaxed flex flex-col gap-2">
                        {item.lead && item.link ? (
                          <>
                            <p>{linkify(item.lead)}</p>
                            <p>
                              <ShopLink href={item.link.href} className="font-semibold text-[#A51C1C] underline underline-offset-4">
                                {item.link.label} →
                              </ShopLink>
                            </p>
                            {(item.rest ?? "").split("\n\n").filter(Boolean).map((t) => (
                              <p key={t}>{linkify(t)}</p>
                            ))}
                          </>
                        ) : (
                          item.answer.split("\n\n").map((t) => (
                            <Fragment key={t}>
                              <p>{linkify(t)}</p>
                            </Fragment>
                          ))
                        )}
                      </div>
                    </details>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </InfoPageView>
    </>
  );
}
