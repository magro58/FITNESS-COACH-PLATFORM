import { NextRequest, NextResponse } from "next/server";
import { requireRole, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertTrainerOwnsStudent } from "@/lib/relationships";
import { measurementSchema } from "@/lib/validation";

// The trainer's own physical assessment (circumferences, body fat %,
// optionally weight) for a student — distinct from the athlete's own
// weight-only log at POST /api/measurements.
export async function POST(req: NextRequest, { params }: { params: Promise<{ studentId: string }> }) {
  try {
    const trainer = await requireRole("TRAINER");
    const { studentId } = await params;

    try {
      await assertTrainerOwnsStudent(trainer.id, studentId);
    } catch {
      return NextResponse.json({ error: "Allievo non trovato" }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    const parsed = measurementSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Dati non validi" }, { status: 400 });

    const hasAnyValue = Object.values(parsed.data).some((v) => v !== null && v !== undefined);
    if (!hasAnyValue) {
      return NextResponse.json({ error: "Inserisci almeno un valore" }, { status: 400 });
    }

    const measurement = await prisma.bodyMeasurement.create({
      data: { studentId, ...parsed.data },
    });

    return NextResponse.json({ measurement });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
