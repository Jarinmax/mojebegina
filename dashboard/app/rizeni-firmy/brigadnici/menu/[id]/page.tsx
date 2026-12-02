import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/data/authContext";
import { isInvoiceIssuer } from "@/lib/data/invoiceAuth";
import { getMenu } from "@/lib/brigadnici/menu";
import MenuEditor from "./MenuEditor";

// Týdenní menu bistra — detail pro vedení (jen Lucie a Jarin).
export const dynamic = "force-dynamic";

export default async function MenuDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getAuthContext();
  if (!ctx || !isInvoiceIssuer(ctx)) notFound();
  const { id } = await params;
  const m = await getMenu(id);
  if (!m) notFound();
  return <MenuEditor m={m} />;
}
