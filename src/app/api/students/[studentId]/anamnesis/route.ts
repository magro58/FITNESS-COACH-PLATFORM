import { NextRequest, NextResponse } from "next/server";
import { requireRole, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertTrainerOwnsStudent } from "@/lib/relationships";
import { anamnesisSchema } from "@/lib/validation";

export async function GET(req: NextRequest, { params }: { params: Promise<{ studentId: string }> }) {
  try {
    const trainer = await requireRole("TRAINER");
    const { studentId } = await params;

    try {
      await assertTrainerOwnsStudent(trainer.id, studentId);
    } catch {
      return NextResponse.json({ error: "Allievo non trovato" }, { status: 404 });
    }

    const anamnesis = await prisma.anamnesticRecord.findUnique({ where: { studentId } });
    return NextResponse.json({ anamnesis });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ studentId: string }> }) {
  try {
    const trainer = await requireRole("TRAINER");
    const { studentId } = await params;

    try {
      await assertTrainerOwnsStudent(trainer.id, studentId);
    } catch {
      return NextResponse.json({ error: "Allievo non trovato" }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    const parsed = anamnesisSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Dati non validi" }, { status: 400 });

    const anamnesis = await prisma.anamnesticRecord.upsert({
      where: { studentId },
      create: { studentId, ...parsed.data },
      update: { ...parsed.data },
    });

    return NextResponse.json({ anamnesis });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
