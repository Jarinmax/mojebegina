import { OPERATOR } from "@/lib/eshop/operator";

// Plovoucí lišta na mobilu (Lucie 29. 11. 2026, audit TOP 5 e-shopu, bod 1):
// formulář „Chci, abyste mi zavolali“ je na telefonu až na ~9. obrazovce,
// proto je kontakt pořád po ruce dole. Na počítači (od md) se neukazuje.
// Nastavení cookies zůstává v patičce.
export default function CafeStickyContact({ samplesAnchor = "vyber-beginy" }: { formAnchor?: string; samplesAnchor?: string }) {
  return (
    <>
      {/* místo pod obsahem, ať lišta nezakryje patičku */}
      <div aria-hidden="true" className="h-16 md:hidden" />
      <div className="fixed inset-x-0 bottom-0 z-30 md:hidden border-t border-[#DDD3BF] bg-white/95 backdrop-blur px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-2px_8px_rgba(60,40,20,0.10)]">
        <div className="flex gap-2">
          <a
            href={OPERATOR.phoneHref}
            className="flex-1 rounded-full border-2 border-[#DDD3BF] py-2.5 text-center text-base font-semibold text-[#2A2622] active:bg-[#F3EDE1]"
          >
            📞 Zavolat
          </a>
          {/* 2. 12. 2026 (Lucie): „Chci ochutnat“ vedlo na formulář „zavolejte mi“, ne na vzorky — teď vede na výběr beginy se vzorky */}
          <a
            href={`#${samplesAnchor}`}
            className="flex-1 rounded-full bg-[#A51C1C] py-2.5 text-center text-base font-semibold text-white active:bg-[#8A1616]"
          >
            4 vzorky zdarma →
          </a>
        </div>
      </div>
    </>
  );
}
