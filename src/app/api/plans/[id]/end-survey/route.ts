import { NextRequest, NextResponse } from "next/server";
import { requireRole, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notify, logActivity } from "@/lib/notifications";
import { planEndSurveySchema } from "@/lib/validation";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const student = await requireRole("STUDENT");
    const { id } = await params;

    const plan = await prisma.workoutPlan.findUnique({
      where: { id },
      include: { endSurvey: true },
    });
    if (!plan || plan.studentId !== student.id) {
      return NextResponse.json({ error: "Scheda non trovata" }, { status: 404 });
    }

    return NextResponse.json({
      planName: plan.name,
      endDate: plan.endDate,
      eligible: !!plan.endDate && plan.endDate <= new Date(),
      survey: plan.endSurvey,
    });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const student = await requireRole("STUDENT");
    const { id } = await params;

    const plan = await prisma.workoutPlan.findUnique({ where: { id } });
    if (!plan || plan.studentId !== student.id) {
      return NextResponse.json({ error: "Scheda non trovata" }, { status: 404 });
    }
    if (!plan.endDate || plan.endDate > new Date()) {
      return NextResponse.json({ error: "Il periodo di validità della scheda non è ancora terminato" }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const parsed = planEndSurveySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Dati non validi" }, { status: 400 });

    const survey = await prisma.planEndSurvey.upsert({
      where: { planId: id },
      create: { planId: id, studentId: student.id, ...parsed.data },
      update: { ...parsed.data },
    });

    if (plan.trainerId) {
      await notify({
        userId: plan.trainerId,
        type: "PLAN_END_SURVEY",
        title: `${student.profile?.displayName ?? "L'allievo"} ha compilato il questionario di fine scheda`,
        body: plan.name,
        resourceType: "student",
        resourceId: student.id,
      });
      await logActivity({
        trainerId: plan.trainerId,
        studentId: student.id,
        type: "PLAN_END_SURVEY",
        message: `Ha compilato il questionario di fine scheda per "${plan.name}"`,
      });
    }

    return NextResponse.json({ survey });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
