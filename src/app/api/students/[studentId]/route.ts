import { NextRequest, NextResponse } from "next/server";
import { requireRole, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertTrainerOwnsStudent } from "@/lib/relationships";

export async function GET(req: NextRequest, { params }: { params: Promise<{ studentId: string }> }) {
  try {
    const trainer = await requireRole("TRAINER");
    const { studentId } = await params;

    try {
      await assertTrainerOwnsStudent(trainer.id, studentId);
    } catch {
      return NextResponse.json({ error: "Allievo non trovato" }, { status: 404 });
    }

    const student = await prisma.user.findUnique({
      where: { id: studentId },
      include: { profile: true },
    });
    if (!student) return NextResponse.json({ error: "Allievo non trovato" }, { status: 404 });

    const [plans, recentSessions, personalRecords, measurements, activity, fatigueEntries, weeklyCheckIns, planEndSurveys, planNotes] = await Promise.all([
      prisma.workoutPlan.findMany({
        where: { studentId, trainerId: trainer.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.workoutSession.findMany({
        where: { studentId },
        orderBy: { startedAt: "desc" },
        take: 10,
        include: { day: true, plan: true },
      }),
      prisma.personalRecord.findMany({
        where: { studentId },
        orderBy: { achievedAt: "desc" },
        take: 10,
      }),
      prisma.bodyMeasurement.findMany({
        where: { studentId },
        orderBy: { recordedAt: "desc" },
        take: 10,
      }),
      prisma.activityEvent.findMany({
        where: { trainerId: trainer.id, studentId },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.fatigueRecoveryEntry.findMany({
        where: { studentId },
        orderBy: { recordedAt: "desc" },
        take: 10,
      }),
      prisma.weeklyCheckIn.findMany({
        where: { studentId },
        orderBy: { weekOf: "desc" },
        take: 10,
      }),
      prisma.planEndSurvey.findMany({
        where: { studentId },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { plan: { select: { name: true } } },
      }),
      prisma.planNote.findMany({
        where: { studentId, plan: { trainerId: trainer.id } },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { plan: { select: { id: true, name: true } } },
      }),
    ]);

    return NextResponse.json({
      student: { id: student.id, email: student.email, profile: student.profile },
      plans,
      recentSessions,
      personalRecords,
      measurements,
      activity,
      fatigueEntries,
      weeklyCheckIns,
      planEndSurveys,
      planNotes,
    });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
