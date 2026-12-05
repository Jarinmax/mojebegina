"use server";

import { revalidatePath } from "next/cache";
import { saveContract, type ContractInput } from "@/lib/smlouvy/contracts";

export async function saveContractAction(input: ContractInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const r = await saveContract(input);
  if (r.ok) revalidatePath("/rizeni-firmy/smlouvy");
  return r.ok ? { ok: true } : r;
}
