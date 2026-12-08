import ShopLink from "@/components/eshop/ShopLink";
import { formatKc } from "@/lib/format";
import type { RememberedDetails } from "@/lib/eshop/rememberedDetails";
import type { AccountPartner } from "@/lib/eshop/account/server";
import { DetailsCard, InvoicesList, LogoutButton, OrdersList, ReferralCard, type InvoiceRow, type OrderRow, type ReferralInfo } from "./AccountParts";
import { REFERRAL_MIN_GOODS_KC, REFERRAL_NEW_CUSTOMER_KC, REFERRAL_REWARD_KC } from "@/lib/eshop/referral";

// Vzhled Můj účet (Lucie 8. 12. 2026) – data dodá page.tsx.
/** Celé koruny bez haléřů do textu akce („200 Kč“). */
const wholeKc = (kc: number) => `${new Intl.NumberFormat("cs-CZ").format(kc)} Kč`;

const cardClass = "rounded-2xl border border-[#E3D9C9] bg-[#FAF6EF] p-4 sm:p-5";

export default function AccountView({
  email,
  company,
  ico,
  partner,
  progress,
  orderRows,
  invoiceRows,
  referral,
  details,
}: {
  email: string;
  company: string | null;
  ico: string | null;
  partner: AccountPartner;
  progress: number;
  orderRows: OrderRow[];
  invoiceRows: InvoiceRow[];
  referral?: ReferralInfo | null;
  details: RememberedDetails;
}) {
  return (
    <div className="max-w-2xl mx-auto px-4 py-8 sm:py-10 flex flex-col gap-4">
      <div>
        {/* Bez oslovení jménem – Begina oslovuje pane/paní + příjmení v 5. pádě, to web spolehlivě neumí (Lucie 8. 12. 2026). */}
        <h1 className="font-serif text-3xl">Můj účet</h1>
        <p className="text-neutral-600">{company ? `${company}${ico ? ` · IČO ${ico}` : ""}` : email}</p>
      </div>

      <section className={cardClass}>
        <h2 className="font-serif text-xl mb-2">Partnerská sleva</h2>
        {partner.percent > 0 ? (
          <p className="text-base">
            Tento měsíc máte <span className="inline-block rounded-full bg-[#A51C1C] text-white font-bold px-2.5 py-0.5">sleva {partner.percent} %</span>
            <span className="block text-sm text-neutral-600 mt-1">Odečte se v pokladně sama.</span>
          </p>
        ) : (
          <p className="text-base">Tento měsíc zatím bez slevy.</p>
        )}
        <div className="h-2.5 rounded-full bg-[#E3D9C9] overflow-hidden mt-3 mb-2" aria-hidden="true">
          <div className="h-full bg-[#A51C1C]" style={{ width: `${progress}%` }} />
        </div>
        <p className="text-sm">
          Tento měsíc zatím <strong>{formatKc(partner.monthGoodsKc)}</strong>
          {partner.next ? (
            <> · do slevy {partner.next.percent} % na příští měsíc chybí <strong>{formatKc(partner.next.missingKc)}</strong></>
          ) : partner.individual ? (
            <> · nad 20 000 Kč domluvíme individuální slevu</>
          ) : null}
        </p>
        <p className="text-xs text-neutral-500 mt-1">
          Počítá se zboží z uhrazených objednávek bez dopravy. <ShopLink href="/partnersky-program" className="underline">Jak partnerský program funguje</ShopLink>
        </p>
      </section>

      {referral && (
        <section className={cardClass}>
          <h2 className="font-serif text-xl mb-1">Doporučte nás kolegům</h2>
          <ReferralCard referral={referral} newKc={wholeKc(REFERRAL_NEW_CUSTOMER_KC)} rewardKc={wholeKc(REFERRAL_REWARD_KC)} minKc={wholeKc(REFERRAL_MIN_GOODS_KC)} />
        </section>
      )}

      <section className={cardClass}>
        <h2 className="font-serif text-xl mb-1">Moje objednávky</h2>
        {orderRows.length === 0 ? (
          <p className="text-sm text-neutral-600">
            Zatím tu nic není. Objednávky se párují podle e-mailu {email}. <ShopLink href="/" className="underline text-[#A51C1C] font-semibold">Vybrat na e-shopu</ShopLink>
          </p>
        ) : (
          <OrdersList orders={orderRows} />
        )}
      </section>

      {invoiceRows.length > 0 && (
        <section className={cardClass}>
          <h2 className="font-serif text-xl mb-1">Moje faktury</h2>
          <InvoicesList invoices={invoiceRows} />
        </section>
      )}

      <DetailsCard details={details} email={email} />

      <div className="flex justify-between items-center text-sm">
        <span className="text-neutral-500">Přihlášeno jako {email}</span>
        <LogoutButton />
      </div>
    </div>
  );
}
