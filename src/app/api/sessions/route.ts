import { NextRequest, NextResponse } from "next/server";
import { requireRole, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { resolveCurrentWeek, resolveDayForWeek } from "@/lib/weekly-progression";

const schema = z.object({ dayId: z.string().min(1) });

export async function GET(req: NextRequest) {
  try {
    const student = await requireRole("STUDENT");
    const { searchParams } = new URL(req.url);
    const limit = Math.min(Number(searchParams.get("limit") ?? 30), 100);
    const status = searchParams.get("status");

    const sessions = await prisma.workoutSession.findMany({
      where: { studentId: student.id, ...(status ? { status: status as never } : {}) },
      orderBy: { startedAt: "desc" },
      take: limit,
      include: { day: true, plan: true },
    });
    return NextResponse.json({ sessions });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}

export async function POST(req: NextRequest) {
  try {
    const student = await requireRole("STUDENT");
    const body = await req.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Giornata richiesta" }, { status: 400 });

    // The client always sends the template's day id (that's what
    // /my-plan/[id] surfaces on the "Inizia" button) — resolve from there
    // which microciclo this student is actually on for that day.
    const templateDay = await prisma.planDay.findUnique({
      where: { id: parsed.data.dayId },
      include: { version: { include: { plan: true } } },
    });
    if (!templateDay || templateDay.version.plan.studentId !== student.id) {
      return NextResponse.json({ error: "Giornata non trovata" }, { status: 404 });
    }
    const plan = templateDay.version.plan;

    let targetDay: { id: string; versionId: string } & {
      exercises: { id: string; customName: string; muscleGroup: string | null; sets: number | null; orderIndex: number }[];
    };
    let weekNumber: number | null = null;

    if (plan.weeklyProgressionEnabled && plan.weeklyProgressionWeeks) {
      const totalWeeks = plan.weeklyProgressionWeeks;
      const version = await prisma.planVersion.findUnique({
        where: { id: templateDay.versionId },
        include: {
          days: { where: { weekId: null }, include: { exercises: { orderBy: { orderIndex: "asc" } } } },
          weeks: {
            orderBy: { weekNumber: "asc" },
            include: { days: { include: { exercises: { orderBy: { orderIndex: "asc" } } } } },
          },
        },
      });
      if (!version) return NextResponse.json({ error: "Giornata non trovata" }, { status: 404 });

      weekNumber = await resolveCurrentWeek({
        planId: plan.id,
        studentId: student.id,
        dayName: templateDay.name,
        totalWeeks,
      });
      const resolved = resolveDayForWeek(version.days, version.weeks, templateDay.name, weekNumber);
      if (!resolved) return NextResponse.json({ error: "Giornata non trovata" }, { status: 404 });
      targetDay = resolved;
    } else {
      const withExercises = await prisma.planDay.findUnique({
        where: { id: templateDay.id },
        include: { exercises: { orderBy: { orderIndex: "asc" } } },
      });
      if (!withExercises) return NextResponse.json({ error: "Giornata non trovata" }, { status: 404 });
      targetDay = withExercises;
    }

    const existing = await prisma.workoutSession.findFirst({
      where: { studentId: student.id, dayId: targetDay.id, status: "IN_PROGRESS" },
    });
    if (existing) {
      return NextResponse.json({ session: existing, resumed: true });
    }

    const session = await prisma.workoutSession.create({
      data: {
        studentId: student.id,
        planId: plan.id,
        planVersionId: targetDay.versionId,
        dayId: targetDay.id,
        weekNumber,
        status: "IN_PROGRESS",
        exerciseLogs: {
          create: targetDay.exercises.map((ex, idx) => ({
            planExerciseId: ex.id,
            exerciseName: ex.customName,
            muscleGroup: ex.muscleGroup,
            orderIndex: idx,
            setLogs: {
              create: Array.from({ length: Math.max(ex.sets ?? 3, 1) }, (_, i) => ({
                setNumber: i + 1,
                completed: false,
              })),
            },
          })),
        },
      },
    });

    return NextResponse.json({ session, resumed: false });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
