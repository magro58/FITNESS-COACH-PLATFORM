import { NextRequest, NextResponse } from "next/server";
import { requireRole, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notify, logActivity } from "@/lib/notifications";
import { planNoteSchema } from "@/lib/validation";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const student = await requireRole("STUDENT");
    const { id } = await params;

    const plan = await prisma.workoutPlan.findUnique({ where: { id } });
    if (!plan || plan.studentId !== student.id) {
      return NextResponse.json({ error: "Scheda non trovata" }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    const parsed = planNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dati non validi" },
        { status: 400 }
      );
    }

    const note = await prisma.planNote.create({
      data: { planId: id, studentId: student.id, body: parsed.data.body },
    });

    if (plan.trainerId) {
      const preview = parsed.data.body.length > 140 ? `${parsed.data.body.slice(0, 140)}…` : parsed.data.body;
      await notify({
        userId: plan.trainerId,
        type: "PLAN_NOTE",
        title: `${student.profile?.displayName ?? "L'allievo"} ha scritto una nota sulla scheda "${plan.name}"`,
        body: preview,
        resourceType: "student",
        resourceId: student.id,
      });
      await logActivity({
        trainerId: plan.trainerId,
        studentId: student.id,
        type: "PLAN_NOTE",
        message: `Ha aggiunto una nota sulla scheda "${plan.name}"`,
      });
    }

    return NextResponse.json({ note });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
