// Smlouvy (Lucie 5. 12. 2026) — podepsaný token pro přímý upload smlouvy do
// privátního Blobu (stejný postup jako Doklady). Cesta: smlouvy/<uuid>.<přípona>.
import { NextResponse, type NextRequest } from "next/server";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { issueSignedToken } from "@vercel/blob";
import { ContractAccessError, requireContractAccess } from "@/lib/smlouvy/contracts";
import { CONTRACT_MAX_BYTES, CONTRACT_MIME, CONTRACT_PATH } from "@/lib/smlouvy/shared";

const TOKEN_VALID_MS = 5 * 60 * 1000;
class PathError extends Error {}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as HandleUploadPresignedBody;
  try {
    const result = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname) => {
        await requireContractAccess();
        if (!CONTRACT_PATH.test(pathname)) throw new PathError("Neplatná cesta nahrávaného souboru.");
        const token = await issueSignedToken({
          pathname,
          operations: ["put"],
          allowedContentTypes: [...CONTRACT_MIME],
          maximumSizeInBytes: CONTRACT_MAX_BYTES,
          validUntil: Date.now() + TOKEN_VALID_MS,
        });
        return { token, urlOptions: { allowedContentTypes: [...CONTRACT_MIME], maximumSizeInBytes: CONTRACT_MAX_BYTES } };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ContractAccessError) return NextResponse.json({ error: error.message }, { status: 403 });
    if (error instanceof PathError) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ error: "Vydání tokenu pro upload selhalo. Zkuste to znovu." }, { status: 400 });
  }
}
