import { z } from "zod";

/** Only allow http(s) URLs — blocks javascript:, data:, and other unsafe schemes in stored links. */
function isSafeHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const safeUrlSchema = z
  .string()
  .trim()
  .refine((v) => v === "" || isSafeHttpUrl(v), "Deve essere un URL http/https valido")
  .optional()
  .nullable();

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email non valida"),
  password: z.string().min(8, "La password deve avere almeno 8 caratteri"),
  displayName: z.string().trim().min(2, "Il nome deve avere almeno 2 caratteri").max(80),
  role: z.enum(["TRAINER", "STUDENT"]),
  inviteCode: z.string().trim().optional(),
});

export const completeOAuthSchema = z.object({
  role: z.enum(["TRAINER", "STUDENT"]),
  inviteCode: z.string().trim().optional(),
});

export const createTicketSchema = z.object({
  subject: z.string().trim().min(3, "Oggetto troppo corto").max(150),
  category: z.enum(["TECHNICAL", "ACCOUNT", "BILLING", "OTHER"]).default("OTHER"),
  message: z.string().trim().min(1, "Messaggio richiesto").max(4000),
});

export const ticketMessageSchema = z.object({
  body: z.string().trim().min(1, "Messaggio richiesto").max(4000),
});

export const ticketStatusSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "CLOSED"]),
});

export const adminUpdateUserSchema = z
  .object({
    isActive: z.boolean().optional(),
    role: z.enum(["TRAINER", "STUDENT"]).optional(),
  })
  .refine((data) => data.isActive !== undefined || data.role !== undefined, {
    message: "Nessuna modifica specificata",
  });

export const adminLinkSchema = z.object({
  trainerId: z.string().min(1, "Seleziona un Personal Trainer"),
  studentId: z.string().min(1, "Seleziona un Allievo"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email non valida"),
  password: z.string().min(1, "Password richiesta"),
});

export const planExerciseSchema = z.object({
  id: z.string().optional(),
  exerciseId: z.string().optional().nullable(),
  customName: z.string().trim().min(1, "Nome esercizio richiesto"),
  muscleGroup: z.string().trim().optional().nullable(),
  orderIndex: z.number().int(),

  sets: z.number().int().min(0).optional().nullable(),
  reps: z.string().trim().optional().nullable(),
  rir: z.number().optional().nullable(),
  restSeconds: z.number().int().optional().nullable(),

  tempoEccentric: z.number().int().optional().nullable(),
  tempoPauseBottom: z.number().int().optional().nullable(),
  tempoConcentric: z.number().int().optional().nullable(),
  tempoPauseTop: z.number().int().optional().nullable(),
  tutSeconds: z.number().int().optional().nullable(),

  isDropset: z.boolean().optional(),
  isRestPause: z.boolean().optional(),
  isSuperset: z.boolean().optional(),
  isGiantSet: z.boolean().optional(),
  isCircuit: z.boolean().optional(),
  isWarmupSet: z.boolean().optional(),
  isAmrap: z.boolean().optional(),
  isEmom: z.boolean().optional(),
  toFailure: z.boolean().optional(),
  supersetGroup: z.string().trim().optional().nullable(),
  circuitGroup: z.string().trim().optional().nullable(),

  priority: z.number().int().optional().nullable(),
  intensityLabel: z.string().trim().optional().nullable(),
  technicalNotes: z.string().trim().optional().nullable(),
  coachNotes: z.string().trim().optional().nullable(),

  videoUrl: safeUrlSchema,
});

export const planDaySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Nome giornata richiesto"),
  orderIndex: z.number().int(),
  notes: z.string().trim().optional().nullable(),
  exercises: z.array(planExerciseSchema).default([]),
});

export const planWeekSchema = z.object({
  weekNumber: z.number().int().min(1).max(52),
  days: z.array(planDaySchema).default([]),
});

export const planSaveSchema = z.object({
  name: z.string().trim().min(1, "Nome scheda richiesto").max(120),
  description: z.string().trim().optional().nullable(),
  goal: z.string().trim().optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  isTemplate: z.boolean().optional(),
  studentId: z.string().optional().nullable(),
  days: z.array(planDaySchema).default([]),
  versionNote: z.string().trim().optional().nullable(),
  // Macrociclo: weeks[] holds only the microcicli the trainer has actually
  // customized — any week number not present here just follows `days` (the
  // template).
  weeklyProgressionEnabled: z.boolean().optional(),
  weeklyProgressionWeeks: z.number().int().min(1).max(52).optional().nullable(),
  weeks: z.array(planWeekSchema).optional().default([]),
});

// The full shape, used by the trainer's own physical-assessment entry
// (circumferences, body fat % — typically taken in person by the PT).
export const measurementSchema = z.object({
  weightKg: z.number().optional().nullable(),
  bodyFatPct: z.number().optional().nullable(),
  chestCm: z.number().optional().nullable(),
  waistCm: z.number().optional().nullable(),
  hipsCm: z.number().optional().nullable(),
  armCm: z.number().optional().nullable(),
  thighCm: z.number().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

// What the athlete can submit themselves: just their own body weight. Any
// other measurement (circumferences, body fat %) is taken by the trainer.
export const studentMeasurementSchema = z.object({
  weightKg: z.number().optional().nullable(),
});

export const anamnesisSchema = z.object({
  pathologies: z.string().trim().optional().nullable(),
  injuries: z.string().trim().optional().nullable(),
  allergies: z.string().trim().optional().nullable(),
  medications: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

export const fatigueSchema = z.object({
  fatigue: z.number().int().min(1).max(10).optional().nullable(),
  energy: z.number().int().min(1).max(10).optional().nullable(),
  recovery: z.number().int().min(1).max(10).optional().nullable(),
  sleepQuality: z.number().int().min(1).max(10).optional().nullable(),
  stress: z.number().int().min(1).max(10).optional().nullable(),
  difficulty: z.number().int().min(1).max(10).optional().nullable(),
  motivation: z.number().int().min(1).max(10).optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

export const weeklyCheckInSchema = z.object({
  energy: z.number().int().min(1).max(10).optional().nullable(),
  sleepQuality: z.number().int().min(1).max(10).optional().nullable(),
  pain: z.number().int().min(1).max(10).optional().nullable(),
  recovery: z.number().int().min(1).max(10).optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

export const planEndSurveySchema = z.object({
  fatigueLevel: z.number().int().min(1).max(10).optional().nullable(),
  fatigueMuscleGroups: z.array(z.string()).optional(),
  stressLevel: z.number().int().min(1).max(10).optional().nullable(),
  painLevel: z.number().int().min(1).max(10).optional().nullable(),
  painLocation: z.string().trim().optional().nullable(),
  difficultyLevel: z.number().int().min(1).max(10).optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

export const planNoteSchema = z.object({
  body: z.string().trim().min(1, "Scrivi qualcosa prima di inviare").max(2000),
});

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  bio: z.string().trim().max(1000).optional().nullable(),
  useAvatar: z.boolean().optional(),
  avatarConfig: z.record(z.string(), z.string()).optional().nullable(),
});
