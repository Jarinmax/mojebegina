import { listCertificates } from "@/lib/vyroba/certificates";
import { todayPrague } from "@/lib/vyroba/batchesServer";
import CertificatesView from "./CertificatesView";

// Výroba → Certifikáty a specifikace surovin (Lucie 6. 12. 2026).
export const dynamic = "force-dynamic";
export const metadata = { title: "Certifikáty a specifikace — Výroba" };

export default async function CertifikatyPage() {
  const docs = await listCertificates();
  return <CertificatesView docs={docs} today={todayPrague()} />;
}
