"use server";
import { revalidatePath } from "next/cache";
import { createReferralLead, type ReferralInput } from "@/lib/data/leadReferral";

export async function createReferralAction(fromLeadId: string, input: ReferralInput) {
  const res = await createReferralLead(fromLeadId, input);
  if (res.ok) revalidatePath(`/rizeni-firmy/obchod/leady/${fromLeadId}`);
  return res;
}
