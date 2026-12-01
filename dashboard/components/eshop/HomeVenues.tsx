import ShopLink from "./ShopLink";
import { HOME_VENUES, HOME_VENUES_ALL_LINK, HOME_VENUES_HOME_MAX, HOME_VENUES_HOME_TITLE } from "@/lib/eshop/homeContent";

// 28. 11. 2026 (Lucie): „Kde už podávají Beginu“. Do 4 podniků pevné dlaždice (počítač v řadě, mobil po dvou).
// Od 5 podniků se dlaždice plynule a pořád posouvají (karusel), aby se vystřídaly všechny názvy;
// při najetí myší se zastaví, kdo má v systému vypnuté animace, vidí je v řádku k posunutí prstem.
// Pod tím odkaz na úplný seznam na Pro kavárny.
type Venue = { name: string; city?: string; serves?: string };

function Tile({ v, className = "" }: { v: Venue; className?: string }) {
  return (
    <li className={`rounded-xl bg-white border border-[#E3D9C9] px-3 py-3 text-center ${className}`}>
      <span className="block font-serif text-lg leading-tight text-[#2A2622]">{v.name}</span>
      {v.city && <span className="mt-0.5 block text-sm text-neutral-600">{v.city}</span>}
    </li>
  );
}

export default function HomeVenues({ venues = HOME_VENUES }: { venues?: Venue[] }) {
  if (venues.length === 0) return null;
  const carousel = venues.length > HOME_VENUES_HOME_MAX;
  // rychlost ~7 s na podnik (Lucie 30. 11. 2026: 4 s bylo na mobilu moc rychlé)
  const duration = `${venues.length * 7}s`;
  return (
    <section className="max-w-6xl mx-auto px-4 pt-8 sm:pt-10" aria-labelledby="kde-podavaji">
      <h2 id="kde-podavaji" className="font-serif text-2xl sm:text-3xl text-center text-[#2A2622] mb-4">{HOME_VENUES_HOME_TITLE}</h2>
      {carousel ? (
        <div className="venues-marquee overflow-hidden" data-testid="venues-carousel">
          <style>{`
            @keyframes venues-scroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }
            .venues-marquee ul { animation: venues-scroll var(--venues-duration) linear infinite; }
            .venues-marquee:hover ul, .venues-marquee:active ul { animation-play-state: paused; }
            @media (prefers-reduced-motion: reduce) {
              .venues-marquee { overflow-x: auto; }
              .venues-marquee ul { animation: none; }
              .venues-marquee [aria-hidden="true"] { display: none; }
            }
          `}</style>
          <ul className="flex w-max gap-3" style={{ ["--venues-duration" as string]: duration }}>
            {venues.map((v) => <Tile key={v.name} v={v} className="w-[11rem] sm:w-[14rem] shrink-0" />)}
            {/* druhá kopie kvůli plynulému dokola; čtečky ji přeskočí */}
            {venues.map((v) => (
              <li key={`kopie-${v.name}`} aria-hidden="true" className="w-[11rem] sm:w-[14rem] shrink-0 rounded-xl bg-white border border-[#E3D9C9] px-3 py-3 text-center">
                <span className="block font-serif text-lg leading-tight text-[#2A2622]">{v.name}</span>
                {v.city && <span className="mt-0.5 block text-sm text-neutral-600">{v.city}</span>}
                        </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {venues.map((v) => <Tile key={v.name} v={v} />)}
        </ul>
      )}
      {/* 1. 12. 2026 (Lucie): odkaz na všechny podniky jen když jich je víc, než karusel rozumně ukáže (nad 12); do té doby karusel ukazuje všechny */}
      {venues.length > 12 && (
        <p className="mt-3 text-center">
          <ShopLink href={HOME_VENUES_ALL_LINK.href} className="text-base font-medium text-[#4A5527] underline underline-offset-4">{HOME_VENUES_ALL_LINK.text}</ShopLink>
        </p>
      )}
    </section>
  );
}
