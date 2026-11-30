import { NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import exercises from "../../../../../../prisma/data/exercises.json";

/**
 * Replaces the global exercise catalog with the bundled data file. Exists so
 * an admin can refresh production's catalog from the deployed app itself —
 * `npm run db:seed` needs a connection string that isn't always at hand
 * (e.g. a Vercel "Secret" env var, which is write-only). Same effect as
 * prisma/seed.ts: trainers' own custom exercises (isGlobal: false) are
 * untouched; old plans keep their copied name/muscleGroup even if their
 * exerciseId gets detached.
 */
export async function POST() {
  try {
    await requireAdmin();

    await prisma.exercise.deleteMany({ where: { isGlobal: true } });
    await prisma.exercise.createMany({
      data: exercises.map((ex) => ({ ...ex, isGlobal: true })),
    });

    return NextResponse.json({ ok: true, count: exercises.length });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
