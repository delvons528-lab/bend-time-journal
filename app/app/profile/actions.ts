"use server";

import { revalidatePath } from "next/cache";
import { requireUserId } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { profileNameSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/types";

function validationResult(error: { flatten: () => { fieldErrors: Record<string, string[] | undefined> } }): ActionResult {
  const fieldErrors = Object.fromEntries(Object.entries(error.flatten().fieldErrors).filter((entry): entry is [string, string[]] => Boolean(entry[1])));
  return { ok: false, message: "Check the profile name and try again.", fieldErrors };
}

export async function updateProfileNameAction(input: unknown): Promise<ActionResult> {
  const parsed = profileNameSchema.safeParse(input);
  if (!parsed.success) return validationResult(parsed.error);
  const userId = await requireUserId();
  await prisma.user.update({ where: { id: userId }, data: { name: parsed.data.name } });
  revalidatePath("/app/profile");
  revalidatePath("/app/dashboard");
  revalidatePath("/app");
  return { ok: true, message: "Profile updated." };
}
