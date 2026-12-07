// Objednat za zákazníka z karty zákazníka (Jarin 7. 12. 2026).
import { sellerHandoffRedirect } from "@/lib/obchod/sellerHandoffServer";

export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: RouteContext<"/rizeni-firmy/obchod/zakaznici/[id]/objednat">) {
  const { id } = await ctx.params;
  return sellerHandoffRedirect(request, { organizationId: id });
}
