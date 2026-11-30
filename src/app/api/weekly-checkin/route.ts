import { NextRequest, NextResponse } from "next/server";
import { requireRole, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notify, logActivity } from "@/lib/notifications";
import { weeklyCheckInSchema } from "@/lib/validation";
import { startOfWeekUTC } from "@/lib/week";

export async function GET() {
  try {
    const student = await requireRole("STUDENT");
    const weekOf = startOfWeekUTC();

    const current = await prisma.weeklyCheckIn.findUnique({
      where: { studentId_weekOf: { studentId: student.id, weekOf } },
    });

    return NextResponse.json({ weekOf, current });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}

export async function POST(req: NextRequest) {
  try {
    const student = await requireRole("STUDENT");
    const body = await req.json().catch(() => ({}));
    const parsed = weeklyCheckInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dati non validi" }, { status: 400 });
    }

    const weekOf = startOfWeekUTC();
    const checkIn = await prisma.weeklyCheckIn.upsert({
      where: { studentId_weekOf: { studentId: student.id, weekOf } },
      create: { studentId: student.id, weekOf, ...parsed.data },
      update: { ...parsed.data },
    });

    const relation = await prisma.trainerStudent.findUnique({ where: { studentId: student.id } });
    if (relation) {
      await notify({
        userId: relation.trainerId,
        type: "WEEKLY_CHECKIN",
        title: `${student.profile?.displayName ?? "L'allievo"} ha compilato il resoconto settimanale`,
        resourceType: "student",
        resourceId: student.id,
      });
      await logActivity({
        trainerId: relation.trainerId,
        studentId: student.id,
        type: "WEEKLY_CHECKIN",
        message: "Ha compilato il resoconto settimanale",
      });
    }

    return NextResponse.json({ checkIn });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
