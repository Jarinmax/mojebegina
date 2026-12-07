// Úřady a dopisy (Lucie 7. 12. 2026) — podepsaný token pro přímý upload dopisu do
// privátního Blobu (stejný postup jako Doklady). Cesta: urady/<uuid>.<přípona>.
import { NextResponse, type NextRequest } from "next/server";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { issueSignedToken } from "@vercel/blob";
import { LetterAccessError, requireLetterAccess } from "@/lib/urady/letters";
import { LETTER_MAX_BYTES, LETTER_MIME, LETTER_PATH } from "@/lib/urady/shared";

const TOKEN_VALID_MS = 5 * 60 * 1000;
class PathError extends Error {}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as HandleUploadPresignedBody;
  try {
    const result = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname) => {
        await requireLetterAccess();
        if (!LETTER_PATH.test(pathname)) throw new PathError("Neplatná cesta nahrávaného souboru.");
        const token = await issueSignedToken({
          pathname,
          operations: ["put"],
          allowedContentTypes: [...LETTER_MIME],
          maximumSizeInBytes: LETTER_MAX_BYTES,
          validUntil: Date.now() + TOKEN_VALID_MS,
        });
        return { token, urlOptions: { allowedContentTypes: [...LETTER_MIME], maximumSizeInBytes: LETTER_MAX_BYTES } };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof LetterAccessError) return NextResponse.json({ error: error.message }, { status: 403 });
    if (error instanceof PathError) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ error: "Vydání tokenu pro upload selhalo. Zkuste to znovu." }, { status: 400 });
  }
}
