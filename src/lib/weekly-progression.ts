import { prisma } from "@/lib/prisma";
import type { PlanDay, PlanExercise, PlanWeek } from "@prisma/client";

type DayWithExercises = PlanDay & { exercises: PlanExercise[] };
type WeekWithDays = PlanWeek & { days: DayWithExercises[] };

/**
 * How far into the macrociclo this student actually is for a given day slot
 * (identified by day name, stable across versions and microcicli), counted
 * from workouts they've completed — never from the calendar. Clamped to the
 * configured number of weeks: once past the last microciclo, training stays
 * on it instead of running off the end of the programming.
 */
export async function resolveCurrentWeek(params: {
  planId: string;
  studentId: string;
  dayName: string;
  totalWeeks: number;
}): Promise<number> {
  const completed = await prisma.workoutSession.count({
    where: {
      planId: params.planId,
      studentId: params.studentId,
      status: "COMPLETED",
      day: { name: params.dayName },
    },
  });
  return Math.min(completed + 1, params.totalWeeks);
}

/**
 * Picks which PlanDay to use for a given day name and week number: the
 * microciclo's own day if that week has been customized, otherwise the
 * template day of the same name.
 */
export function resolveDayForWeek(
  templateDays: DayWithExercises[],
  weeks: WeekWithDays[],
  dayName: string,
  weekNumber: number
): DayWithExercises | null {
  const week = weeks.find((w) => w.weekNumber === weekNumber);
  const weekDay = week?.days.find((d) => d.name === dayName);
  if (weekDay) return weekDay;
  return templateDays.find((d) => d.name === dayName) ?? null;
}
