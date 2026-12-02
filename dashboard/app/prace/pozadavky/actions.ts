"use server";

// Požadavky týmu pro vedení — oprávnění ověřuje datová vrstva (lib/data/teamRequests.ts).
import { revalidatePath } from "next/cache";
import { resolveTeamRequest, submitTeamRequest } from "@/lib/data/teamRequests";

export type RequestActionState = { error: string } | { success: string } | null;

export async function submitRequestAction(_prev: RequestActionState, formData: FormData): Promise<RequestActionState> {
  try {
    const result = await submitTeamRequest({
      title: String(formData.get("title") ?? ""),
      body: String(formData.get("body") ?? ""),
      leadId: null,
      via: "app",
    });
    if (!result.ok) return { error: result.error };
    revalidatePath("/prace/pozadavky");
    revalidatePath("/prace");
    return { success: result.message };
  } catch (error) {
    console.error("submitRequestAction", error);
    return { error: "Požadavek se nepodařilo odeslat." };
  }
}

export async function resolveRequestAction(_prev: RequestActionState, formData: FormData): Promise<RequestActionState> {
  try {
    const result = await resolveTeamRequest({
      id: String(formData.get("id") ?? ""),
      status: String(formData.get("status") ?? ""),
      note: String(formData.get("note") ?? ""),
    });
    if (!result.ok) return { error: result.error };
    revalidatePath("/prace/pozadavky");
    revalidatePath("/prace");
    return { success: result.message };
  } catch (error) {
    console.error("resolveRequestAction", error);
    return { error: "Požadavek se nepodařilo uložit." };
  }
}
