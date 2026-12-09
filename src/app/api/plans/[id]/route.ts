import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRole, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { planSaveSchema } from "@/lib/validation";
import { createPlanVersion, computeChangeSummary, sanitizeWeeks } from "@/lib/plans";
import { notify, logActivity } from "@/lib/notifications";
import { assertTrainerOwnsStudent } from "@/lib/relationships";
import { resolveCurrentWeek, resolveDayForWeek } from "@/lib/weekly-progression";

async function loadPlanForViewer(planId: string, userId: string, role: string) {
  const plan = await prisma.workoutPlan.findUnique({
    where: { id: planId },
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 1,
        include: {
          days: {
            where: { weekId: null },
            orderBy: { orderIndex: "asc" },
            include: { exercises: { orderBy: { orderIndex: "asc" } } },
          },
          weeks: {
            orderBy: { weekNumber: "asc" },
            include: { days: { include: { exercises: { orderBy: { orderIndex: "asc" } } } } },
          },
        },
      },
      student: { select: { id: true, profile: true } },
      studentNotes: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!plan) return null;
  const allowed = role === "TRAINER" ? plan.trainerId === userId : plan.studentId === userId;
  if (!allowed) return null;
  return plan;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const plan = await loadPlanForViewer(id, user.id, user.role);
    if (!plan) return NextResponse.json({ error: "Scheda non trovata" }, { status: 404 });

    const versionHistory = await prisma.planVersion.findMany({
      where: { planId: id },
      orderBy: { versionNumber: "desc" },
      select: { id: true, versionNumber: true, note: true, createdAt: true },
    });
    const changelog = await prisma.planChangeLog.findMany({
      where: { planId: id },
      orderBy: { versionNumber: "desc" },
    });

    // The athlete never picks a microciclo: resolve each day to the one
    // their completed-workout count actually puts them in, so the numbers
    // they see before pressing "Inizia" match what training will load.
    let resolvedPlan = plan;
    if (user.role === "STUDENT" && plan.weeklyProgressionEnabled && plan.weeklyProgressionWeeks) {
      const version = plan.versions[0];
      const totalWeeks = plan.weeklyProgressionWeeks;
      const resolvedDays = await Promise.all(
        version.days.map(async (day) => {
          const currentWeek = await resolveCurrentWeek({
            planId: plan.id,
            studentId: user.id,
            dayName: day.name,
            totalWeeks,
          });
          const resolved = resolveDayForWeek(version.days, version.weeks, day.name, currentWeek) ?? day;
          return { ...resolved, id: day.id, currentWeek, totalWeeks };
        })
      );
      resolvedPlan = { ...plan, versions: [{ ...version, days: resolvedDays }] };
    }

    return NextResponse.json({ plan: resolvedPlan, versionHistory, changelog });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const trainer = await requireRole("TRAINER");
    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = planSaveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dati non validi" },
        { status: 400 }
      );
    }
    const data = parsed.data;

    const plan = await prisma.workoutPlan.findUnique({
      where: { id },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
          include: { days: { include: { exercises: true } } },
        },
      },
    });
    if (!plan || plan.trainerId !== trainer.id) {
      return NextResponse.json({ error: "Scheda non trovata" }, { status: 404 });
    }

    if (data.studentId) {
      try {
        await assertTrainerOwnsStudent(trainer.id, data.studentId);
      } catch {
        return NextResponse.json({ error: "Allievo non valido" }, { status: 403 });
      }
    }

    const hadStudent = !!plan.studentId;
    const willHaveStudent = !!data.studentId;
    // A template is a reusable, unassigned blueprint: assigning a student
    // to it turns it into a concrete plan for that athlete, so the two
    // states are mutually exclusive (same invariant as /plans/[id]/assign).
    const nextIsTemplate = willHaveStudent ? false : data.isTemplate ?? false;

    const isAssigned = hadStudent;
    const currentVersion = plan.versions[0];

    const totalWeeks = data.weeklyProgressionEnabled ? data.weeklyProgressionWeeks ?? 0 : 0;
    const weeks = data.weeklyProgressionEnabled ? sanitizeWeeks(data.weeks, data.days, totalWeeks) : [];

    let newVersionNumber = plan.currentVersionNumber;
    let changeSummary: string | null = null;

    if (isAssigned) {
      newVersionNumber = plan.currentVersionNumber + 1;
      changeSummary = computeChangeSummary(currentVersion?.days ?? [], data.days);
      await createPlanVersion({
        planId: plan.id,
        versionNumber: newVersionNumber,
        createdById: trainer.id,
        note: data.versionNote ?? changeSummary,
        days: data.days,
        weeks,
      });
    } else {
      // Not yet assigned: overwrite the draft in place, no version bump.
      if (currentVersion) {
        await prisma.planDay.deleteMany({ where: { versionId: currentVersion.id } });
        await prisma.planVersion.delete({ where: { id: currentVersion.id } });
      }
      await createPlanVersion({
        planId: plan.id,
        versionNumber: newVersionNumber,
        createdById: trainer.id,
        note: "Bozza",
        days: data.days,
        weeks,
      });
    }

    const newlyAssigned = willHaveStudent && (!hadStudent || data.studentId !== plan.studentId);

    const updated = await prisma.workoutPlan.update({
      where: { id: plan.id },
      data: {
        name: data.name,
        description: data.description ?? null,
        goal: data.goal ?? null,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
        notes: data.notes ?? null,
        currentVersionNumber: newVersionNumber,
        studentId: data.studentId ?? null,
        isTemplate: nextIsTemplate,
        status: willHaveStudent ? "ACTIVE" : "DRAFT",
        weeklyProgressionEnabled: data.weeklyProgressionEnabled ?? false,
        weeklyProgressionWeeks: data.weeklyProgressionEnabled ? data.weeklyProgressionWeeks ?? null : null,
        ...(newlyAssigned ? { assignedAt: new Date() } : {}),
      },
    });

    if (isAssigned && !newlyAssigned && willHaveStudent && plan.studentId) {
      await prisma.planChangeLog.create({
        data: {
          planId: plan.id,
          versionNumber: newVersionNumber,
          summary: changeSummary ?? "Scheda aggiornata",
        },
      });
      await notify({
        userId: plan.studentId,
        type: "PLAN_UPDATED",
        title: `La scheda "${updated.name}" è stata aggiornata`,
        body: changeSummary ?? undefined,
        resourceType: "plan",
        resourceId: plan.id,
      });
      await logActivity({
        trainerId: trainer.id,
        studentId: plan.studentId,
        type: "PLAN_UPDATED",
        message: `Hai modificato la scheda "${updated.name}" (v${newVersionNumber})`,
      });
    }

    if (newlyAssigned && data.studentId) {
      await notify({
        userId: data.studentId,
        type: "PLAN_ASSIGNED",
        title: `Ti è stata assegnata una nuova scheda: ${updated.name}`,
        body: updated.goal ?? undefined,
        resourceType: "plan",
        resourceId: plan.id,
      });
      await logActivity({
        trainerId: trainer.id,
        studentId: data.studentId,
        type: "PLAN_ASSIGNED",
        message: `Hai assegnato la scheda "${updated.name}"`,
      });
    }

    return NextResponse.json({ plan: updated, versionNumber: newVersionNumber });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const trainer = await requireRole("TRAINER");
    const { id } = await params;
    const plan = await prisma.workoutPlan.findUnique({ where: { id } });
    if (!plan || plan.trainerId !== trainer.id) {
      return NextResponse.json({ error: "Scheda non trovata" }, { status: 404 });
    }
    await prisma.workoutPlan.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
