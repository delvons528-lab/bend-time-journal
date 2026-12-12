"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/dal";
import { playbookSetupSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/types";

function errors(error: z.ZodError): ActionResult {
  const fieldErrors = Object.fromEntries(Object.entries(error.flatten().fieldErrors).filter((row): row is [string, string[]] => Boolean(row[1])));
  return { ok: false, message: "Check the setup details and try again.", fieldErrors };
}

const setupIdSchema = z.string().trim().min(1).max(120);

export async function createSetupAction(input: unknown): Promise<ActionResult> {
  const parsed = playbookSetupSchema.safeParse(input);
  if (!parsed.success) return errors(parsed.error);
  const userId = await requireUserId();
  try {
    await prisma.playbookSetup.create({
      data: {
        userId,
        name: parsed.data.name,
        description: parsed.data.description,
        entryCriteria: { create: parsed.data.entryCriteria.map((label, position) => ({ label, position })) },
      },
    });
    revalidatePath("/app/playbook");
    return { ok: true, message: "Setup created." };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return { ok: false, message: "A setup with this name already exists." };
    return { ok: false, message: "We couldn't create this setup." };
  }
}

export async function updateSetupAction(id: string, input: unknown): Promise<ActionResult> {
  const validId = setupIdSchema.safeParse(id);
  const parsed = playbookSetupSchema.safeParse(input);
  if (!validId.success) return { ok: false, message: "This setup could not be found." };
  if (!parsed.success) return errors(parsed.error);
  const userId = await requireUserId();
  const owned = await prisma.playbookSetup.findFirst({ where: { id: validId.data, userId }, select: { id: true } });
  if (!owned) return { ok: false, message: "This setup could not be found." };
  try {
    await prisma.$transaction(async (tx) => {
      await tx.playbookSetup.update({ where: { id: owned.id }, data: { name: parsed.data.name, description: parsed.data.description } });
      await tx.setupCriteria.deleteMany({ where: { setupId: owned.id } });
      if (parsed.data.entryCriteria.length) {
        await tx.setupCriteria.createMany({ data: parsed.data.entryCriteria.map((label, position) => ({ setupId: owned.id, label, position })) });
      }
    });
    revalidatePath("/app/playbook");
    revalidatePath("/app/playbook/" + owned.id);
    return { ok: true, message: "Setup updated." };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return { ok: false, message: "A setup with this name already exists." };
    return { ok: false, message: "We couldn't update this setup." };
  }
}

export async function setSetupActiveAction(id: string, isActive: boolean): Promise<ActionResult> {
  const validId = setupIdSchema.safeParse(id);
  const active = z.boolean().safeParse(isActive);
  if (!validId.success || !active.success) return { ok: false, message: "This setup could not be updated." };
  const userId = await requireUserId();
  const result = await prisma.playbookSetup.updateMany({ where: { id: validId.data, userId }, data: { isActive: active.data } });
  if (!result.count) return { ok: false, message: "This setup could not be found." };
  revalidatePath("/app/playbook");
  revalidatePath("/app/trades/new");
  return { ok: true, message: active.data ? "Setup activated." : "Setup deactivated." };
}

export async function deleteSetupAction(id: string): Promise<ActionResult> {
  const validId = setupIdSchema.safeParse(id);
  if (!validId.success) return { ok: false, message: "This setup could not be found." };
  const userId = await requireUserId();
  const setup = await prisma.playbookSetup.findFirst({ where: { id: validId.data, userId }, select: { id: true } });
  if (!setup) return { ok: false, message: "This setup could not be found." };
  const tradeCount = await prisma.trade.count({ where: { setupId: setup.id, account: { is: { userId } } } });
  if (tradeCount) return { ok: false, message: "This setup is used by trades. Deactivate it to keep those records intact." };
  await prisma.playbookSetup.delete({ where: { id: setup.id } });
  revalidatePath("/app/playbook");
  return { ok: true, message: "Setup deleted." };
}
