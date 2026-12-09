import { prisma } from "@/lib/prisma";
import type { z } from "zod";
import type { planDaySchema, planWeekSchema } from "@/lib/validation";
import type { Prisma } from "@prisma/client";

type DayInput = z.infer<typeof planDaySchema>;
type WeekInput = z.infer<typeof planWeekSchema>;

function buildDayCreate(
  day: DayInput,
  dayIndex: number,
  owner: { versionId: string; weekId?: string | null }
): Prisma.PlanDayUncheckedCreateInput {
  return {
    versionId: owner.versionId,
    weekId: owner.weekId ?? null,
    name: day.name,
    orderIndex: day.orderIndex ?? dayIndex,
    notes: day.notes ?? null,
    exercises: {
      create: day.exercises.map((ex, exIndex) => ({
        exerciseId: ex.exerciseId ?? null,
        customName: ex.customName,
        muscleGroup: ex.muscleGroup ?? null,
        orderIndex: ex.orderIndex ?? exIndex,
        sets: ex.sets ?? null,
        reps: ex.reps ?? null,
        rir: ex.rir ?? null,
        restSeconds: ex.restSeconds ?? null,
        tempoEccentric: ex.tempoEccentric ?? null,
        tempoPauseBottom: ex.tempoPauseBottom ?? null,
        tempoConcentric: ex.tempoConcentric ?? null,
        tempoPauseTop: ex.tempoPauseTop ?? null,
        tutSeconds: ex.tutSeconds ?? null,
        isDropset: ex.isDropset ?? false,
        isRestPause: ex.isRestPause ?? false,
        isSuperset: ex.isSuperset ?? false,
        isGiantSet: ex.isGiantSet ?? false,
        isCircuit: ex.isCircuit ?? false,
        isWarmupSet: ex.isWarmupSet ?? false,
        isAmrap: ex.isAmrap ?? false,
        isEmom: ex.isEmom ?? false,
        toFailure: ex.toFailure ?? false,
        supersetGroup: ex.supersetGroup ?? null,
        circuitGroup: ex.circuitGroup ?? null,
        priority: ex.priority ?? null,
        intensityLabel: ex.intensityLabel ?? null,
        technicalNotes: ex.technicalNotes ?? null,
        coachNotes: ex.coachNotes ?? null,
        videoUrl: ex.videoUrl ?? null,
      })),
    },
  };
}

/**
 * Drops anything that can't correspond to a real microciclo: weeks beyond
 * the configured count, and days whose name no longer matches a template
 * day (e.g. the trainer renamed or deleted that day after customizing a
 * week for it).
 */
export function sanitizeWeeks(weeks: WeekInput[], templateDays: DayInput[], totalWeeks: number): WeekInput[] {
  const templateNames = new Set(templateDays.map((d) => d.name));
  return weeks
    .filter((w) => w.weekNumber >= 1 && w.weekNumber <= totalWeeks)
    .map((w) => ({ ...w, days: w.days.filter((d) => templateNames.has(d.name)) }))
    .filter((w) => w.days.length > 0);
}

/** Creates a new PlanVersion (with its template days/exercises, and any
 * customized microcicli) for a plan and returns it.
 *
 * Days are created with explicit versionId/weekId (rather than nested under
 * a single `planVersion.create`) because a PlanDay has two required parents
 * — its version and, for a microciclo day, its week — and Prisma's nested
 * writes can't resolve both at once when the version itself doesn't exist
 * yet. Everything runs in one transaction so a mid-way failure can't leave
 * a version with only some of its days. */
export async function createPlanVersion(params: {
  planId: string;
  versionNumber: number;
  createdById: string;
  note?: string | null;
  days: DayInput[];
  weeks?: WeekInput[];
}) {
  return prisma.$transaction(async (tx) => {
    const version = await tx.planVersion.create({
      data: {
        planId: params.planId,
        versionNumber: params.versionNumber,
        note: params.note ?? null,
        createdById: params.createdById,
      },
    });

    const days = await Promise.all(
      params.days.map((day, i) =>
        tx.planDay.create({
          data: buildDayCreate(day, i, { versionId: version.id }),
          include: { exercises: true },
        })
      )
    );

    const weeks = [];
    for (const week of params.weeks ?? []) {
      const weekRow = await tx.planWeek.create({
        data: { versionId: version.id, weekNumber: week.weekNumber },
      });
      const weekDays = await Promise.all(
        week.days.map((day, i) =>
          tx.planDay.create({
            data: buildDayCreate(day, i, { versionId: version.id, weekId: weekRow.id }),
            include: { exercises: true },
          })
        )
      );
      weeks.push({ ...weekRow, days: weekDays });
    }

    return { ...version, days, weeks };
  });
}

/** Produces a short human-readable diff summary between two versions' exercise sets. */
export function computeChangeSummary(
  oldDays: Array<{ name: string; exercises: Array<{ customName: string; sets: number | null; reps: string | null; rir: number | null }> }>,
  newDays: DayInput[]
): string {
  const oldNames = new Set(oldDays.flatMap((d) => d.exercises.map((e) => e.customName.toLowerCase())));
  const newNames = new Set(newDays.flatMap((d) => d.exercises.map((e) => e.customName.toLowerCase())));

  const added = [...newNames].filter((n) => !oldNames.has(n));
  const removed = [...oldNames].filter((n) => !newNames.has(n));

  const oldDayCount = oldDays.length;
  const newDayCount = newDays.length;

  const parts: string[] = [];
  if (newDayCount !== oldDayCount) {
    parts.push(`giornate: ${oldDayCount} → ${newDayCount}`);
  }
  if (added.length) parts.push(`${added.length} esercizi aggiunti`);
  if (removed.length) parts.push(`${removed.length} esercizi rimossi`);

  // Detect parameter changes on exercises present in both versions.
  let changedParams = 0;
  const oldByName = new Map(oldDays.flatMap((d) => d.exercises.map((e) => [e.customName.toLowerCase(), e] as const)));
  for (const day of newDays) {
    for (const ex of day.exercises) {
      const prev = oldByName.get(ex.customName.toLowerCase());
      if (prev && (prev.sets !== (ex.sets ?? null) || prev.reps !== (ex.reps ?? null) || prev.rir !== (ex.rir ?? null))) {
        changedParams++;
      }
    }
  }
  if (changedParams > 0) parts.push(`${changedParams} esercizi con parametri modificati`);

  if (parts.length === 0) return "Modifiche minori alla scheda";
  return parts.join(", ");
}
