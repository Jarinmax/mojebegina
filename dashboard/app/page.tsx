import { redirect } from "next/navigation";
import { landingForExecutive } from "@/lib/data/workTasksAuth";
import { requireCustomerContext } from "@/lib/data/dashboard";
import { getCurrentCollaboratorLanding } from "@/lib/data/collaboratorCards";
import { getCurrentProductionLanding } from "@/lib/data/productionCard";

export const dynamic = "force-dynamic";

// Rozcestník po přihlášení do MojeBegina. Zákaznická část (přehled, objednávky,
// profil, výhody…) byla 8. 12. 2026 zrušena (Jarin) – zákazníci mají jedno
// přihlášení: „Můj účet“ na begina.cz (kód e-mailem).
const ESHOP_ACCOUNT_URL = "https://begina.cz/ucet";

export default async function Page() {
  const { ctx } = await requireCustomerContext();

  const collaboratorLanding = await getCurrentCollaboratorLanding(ctx.userId);
  if (collaboratorLanding && ctx.systemRole !== "ADMIN" && ctx.systemRole !== "EXECUTIVE") {
    redirect(collaboratorLanding);
  }

  const productionLanding = await getCurrentProductionLanding(ctx.userId);
  if (productionLanding && ctx.systemRole !== "ADMIN" && ctx.systemRole !== "EXECUTIVE") {
    redirect(productionLanding);
  }

  // Role pochází ze server-side session (getAuthContext), ne od klienta.
  if (ctx.systemRole === "ADMIN") redirect("/admin");
  if (ctx.systemRole === "EXECUTIVE") redirect(landingForExecutive(ctx.userId));

  redirect(ESHOP_ACCOUNT_URL);
}
