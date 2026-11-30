import { NextResponse } from "next/server";
import { requireRole, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertTrainerOwnsStudent } from "@/lib/relationships";
import { computeSustainability, sustainabilityStatus } from "@/lib/sustainability";
import { generateInsights, type AthleteSignals } from "@/lib/ai-insights";

const WINDOW_DAYS = 30;

export async function GET(req: Request, { params }: { params: Promise<{ studentId: string }> }) {
  try {
    const trainer = await requireRole("TRAINER");
    const { studentId } = await params;

    try {
      await assertTrainerOwnsStudent(trainer.id, studentId);
    } catch {
      return NextResponse.json({ error: "Allievo non trovato" }, { status: 404 });
    }

    const now = new Date();
    const since = new Date(now.getTime() - WINDOW_DAYS * 86400000);
    const prevSince = new Date(since.getTime() - WINDOW_DAYS * 86400000);
    const last7 = new Date(now.getTime() - 7 * 86400000);
    const prior21Start = new Date(now.getTime() - 28 * 86400000);

    const [sessions, fatigueEntries, weeklyCheckIns] = await Promise.all([
      prisma.workoutSession.findMany({
        where: { studentId, status: "COMPLETED", completedAt: { gte: prevSince } },
        include: {
          exerciseLogs: {
            include: { setLogs: { where: { completed: true } }, planExercise: true },
          },
        },
      }),
      prisma.fatigueRecoveryEntry.findMany({ where: { studentId, recordedAt: { gte: since } } }),
      prisma.weeklyCheckIn.findMany({ where: { studentId }, orderBy: { weekOf: "desc" }, take: 2 }),
    ]);

    const currentSessions = sessions.filter((s) => s.completedAt && s.completedAt >= since);
    const previousSessions = sessions.filter((s) => s.completedAt && s.completedAt < since);

    function sessionVolume(s: (typeof sessions)[number]) {
      let volume = 0;
      for (const log of s.exerciseLogs) {
        for (const set of log.setLogs) {
          if (set.weightKg && set.reps) volume += set.weightKg * set.reps;
        }
      }
      return volume;
    }

    const currentVolume = currentSessions.reduce((a, s) => a + sessionVolume(s), 0);
    const previousVolume = previousSessions.reduce((a, s) => a + sessionVolume(s), 0);
    const volumeChangePct =
      previousVolume > 0
        ? Math.round(((currentVolume - previousVolume) / previousVolume) * 100)
        : currentVolume > 0
          ? 100
          : 0;
    const volumeTrend = volumeChangePct > 8 ? "in_crescita" : volumeChangePct < -8 ? "in_calo" : "stabile";

    let plannedSum = 0;
    let actualSum = 0;
    let rirSampleSize = 0;
    for (const s of currentSessions) {
      for (const log of s.exerciseLogs) {
        const plannedRir = log.planExercise?.rir;
        if (plannedRir == null) continue;
        for (const set of log.setLogs) {
          if (set.rir == null) continue;
          plannedSum += plannedRir;
          actualSum += set.rir;
          rirSampleSize += 1;
        }
      }
    }
    const rirAdherence =
      rirSampleSize > 0
        ? { plannedAvg: plannedSum / rirSampleSize, actualAvg: actualSum / rirSampleSize, sampleSize: rirSampleSize }
        : null;

    const last7Count = currentSessions.filter((s) => s.completedAt && s.completedAt >= last7).length;
    const prior21Count = sessions.filter(
      (s) => s.completedAt && s.completedAt >= prior21Start && s.completedAt < last7
    ).length;
    const avgPrior = prior21Count / 3;
    const frequencyDeltaPct = avgPrior > 0 ? Math.round(((last7Count - avgPrior) / avgPrior) * 100) : null;

    const painValues = weeklyCheckIns.map((w) => w.pain).filter((p): p is number => p != null);
    const recentPain = painValues.length > 0 ? painValues.reduce((a, b) => a + b, 0) / painValues.length : null;

    const sustainabilityResult = computeSustainability(fatigueEntries);
    const signals: AthleteSignals = {
      volumeTrend,
      volumeChangePct,
      sustainability: sustainabilityResult
        ? { score: sustainabilityResult.score, status: sustainabilityStatus(sustainabilityResult.score) }
        : null,
      recentPain,
      frequencyDeltaPct,
      rirAdherence,
      sessionsConsidered: currentSessions.length,
    };

    return NextResponse.json({ insights: generateInsights(signals), signals });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
