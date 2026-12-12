import ShopLink from "./ShopLink";

// 2. 12. 2026 (Lucie): nabídka „begina 3 l + 4 vzorky zdarma“ musí být vidět hned, na každé stránce.
// Vzorky si zákazník vybere v košíku (CartSamplePicker), jakmile v něm má beginu 3 l.
export default function SampleOfferBar() {
  return (
    <div className="bg-[#A51C1C] text-white print:hidden">
      <p className="max-w-7xl mx-auto px-4 py-2 text-center text-sm sm:text-base leading-snug">
        <span aria-hidden="true">🎁 </span>
        <strong className="font-semibold">K první objednávce 4 vzorky zdarma</strong>
        <span className="hidden sm:inline"> (2 polévky a 2 sirupy) – k jakékoli begině 3 l kromě čajů.</span>{" "}
        {/* Lucie 12. 12. 2026: dárek ke každé první begině 3 l kromě čajů */}
        <ShopLink href="/pro-kavarny#vyber-beginy" className="underline underline-offset-4 font-semibold whitespace-nowrap">
          Vybrat beginu →
        </ShopLink>
      </p>
    </div>
  );
}
