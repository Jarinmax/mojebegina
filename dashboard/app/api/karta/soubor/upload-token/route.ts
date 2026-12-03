// Soubory k úkolu brigádníka — podepsaný token pro přímé nahrání části souboru
// do privátního Blobu. clientPayload = osobní odkaz (token) brigádníka; úkol
// musí patřit jemu (cesta karta-soubory/<úkol>/<soubor>/part-NNNN).
import { NextResponse, type NextRequest } from "next/server";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { issueSignedToken } from "@vercel/blob";
import { taskOfToken } from "@/lib/brigadnici/taskFiles";
import { PART_BYTES, PART_RE } from "@/lib/brigadnici/taskFilesShared";

const TOKEN_VALID_MS = 30 * 60 * 1000;
class DenyError extends Error {}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as HandleUploadPresignedBody;
  try {
    const result = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname, clientPayload) => {
        const m = pathname.match(PART_RE);
        if (!m) throw new DenyError("Neplatná cesta souboru.");
        if (!(await taskOfToken(clientPayload ?? "", m[1]))) throw new DenyError("Úkol nenalezen.");
        const opts = { allowedContentTypes: ["application/octet-stream"], maximumSizeInBytes: PART_BYTES + 1024 };
        const token = await issueSignedToken({ pathname, operations: ["put"], ...opts, validUntil: Date.now() + TOKEN_VALID_MS });
        return { token, urlOptions: opts };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof DenyError) return NextResponse.json({ error: error.message }, { status: 403 });
    console.error("Karta: token pro nahrání selhal", error);
    return NextResponse.json({ error: "Nahrání se nepodařilo spustit, zkus to znovu." }, { status: 400 });
  }
}
