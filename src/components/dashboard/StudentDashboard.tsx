"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { PlayCircle, Trophy, CalendarCheck, Flame, ClipboardCheck, CheckCircle2, FileCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { WeeklyCheckInDialog } from "@/components/WeeklyCheckInDialog";
import { PlanEndSurveyDialog, type PlanEndSurveyValues } from "@/components/PlanEndSurveyDialog";

interface DashboardData {
  activePlan: {
    id: string;
    name: string;
    versions: Array<{ days: Array<{ id: string; name: string; exercises: unknown[] }> }>;
  } | null;
  lastSession: { completedAt: string | null; day: { name: string } | null } | null;
  sessionsThisWeek: number;
  recentPRs: Array<{ id: string; exerciseName: string; weightKg: number; reps: number }>;
  unreadNotifications: number;
  pendingPlanEndSurvey: { id: string; name: string } | null;
}

interface WeeklyCheckInState {
  weekOf: string;
  current: { id: string; energy: number | null; sleepQuality: number | null; pain: number | null; recovery: number | null; notes: string | null } | null;
}

export function StudentDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [startingDayId, setStartingDayId] = useState<string | null>(null);
  const [weeklyCheckIn, setWeeklyCheckIn] = useState<WeeklyCheckInState | null>(null);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [submittingCheckIn, setSubmittingCheckIn] = useState(false);
  const [endSurveyOpen, setEndSurveyOpen] = useState(false);
  const [submittingEndSurvey, setSubmittingEndSurvey] = useState(false);
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    fetch("/api/dashboard/student")
      .then((r) => r.json())
      .then(setData);
    fetch("/api/weekly-checkin")
      .then((r) => r.json())
      .then(setWeeklyCheckIn);
  }, []);

  async function submitWeeklyCheckIn(values: Record<string, number | string>) {
    setSubmittingCheckIn(true);
    try {
      const res = await fetch("/api/weekly-checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await res.json();
      if (!res.ok) throw new Error();
      setWeeklyCheckIn((prev) => (prev ? { ...prev, current: result.checkIn } : prev));
      setCheckInOpen(false);
      toast.success("Resoconto settimanale inviato");
    } catch {
      toast.error("Errore durante l'invio del resoconto");
    } finally {
      setSubmittingCheckIn(false);
    }
  }

  async function submitEndSurvey(values: PlanEndSurveyValues) {
    if (!data?.pendingPlanEndSurvey) return;
    setSubmittingEndSurvey(true);
    try {
      const res = await fetch(`/api/plans/${data.pendingPlanEndSurvey.id}/end-survey`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!res.ok) throw new Error();
      setData((prev) => (prev ? { ...prev, pendingPlanEndSurvey: null } : prev));
      setEndSurveyOpen(false);
      toast.success("Questionario di fine scheda inviato");
    } catch {
      toast.error("Errore durante l'invio del questionario");
    } finally {
      setSubmittingEndSurvey(false);
    }
  }

  async function startDay(dayId: string) {
    setStartingDayId(dayId);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayId }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error();
      router.push(`/train/${d.session.id}`);
    } catch {
      toast.error("Errore durante l'avvio dell'allenamento");
      setStartingDayId(null);
    }
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40" />
        <Skeleton className="h-24" />
      </div>
    );
  }

  const days = data.activePlan?.versions[0]?.days ?? [];
  const nextDay = days[0];

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Ciao! 👋</h1>
        <p className="text-sm text-muted-foreground">Ecco il tuo riepilogo di oggi.</p>
      </div>

      {data.activePlan && nextDay ? (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
            <p className="text-sm text-muted-foreground">Prossimo allenamento</p>
            <p className="text-xl font-bold">{nextDay.name}</p>
            <p className="text-sm text-muted-foreground">{data.activePlan.name}</p>
            <Button size="lg" loading={startingDayId === nextDay.id} onClick={() => startDay(nextDay.id)}>
              <PlayCircle size={18} /> Inizia allenamento
            </Button>
          </CardContent>
        </Card>
      ) : (
        <EmptyState title="Nessuna scheda attiva" description="Il tuo Personal Trainer non ti ha ancora assegnato una scheda." />
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-5 text-center">
            <CalendarCheck size={20} className="mx-auto mb-1 text-primary" />
            <p className="text-xl font-bold">{data.sessionsThisWeek}</p>
            <p className="text-xs text-muted-foreground">Allenamenti questa settimana</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 text-center">
            <Flame size={20} className="mx-auto mb-1 text-accent" />
            <p className="text-xl font-bold">{data.recentPRs.length}</p>
            <p className="text-xs text-muted-foreground">Record recenti</p>
          </CardContent>
        </Card>
        <Card className="col-span-2 sm:col-span-1">
          <CardContent className="pt-5 text-center">
            <p className="text-xl font-bold">
              {data.lastSession?.completedAt
                ? formatDistanceToNow(new Date(data.lastSession.completedAt), { addSuffix: true, locale: it })
                : "Mai"}
            </p>
            <p className="text-xs text-muted-foreground">Ultimo allenamento</p>
          </CardContent>
        </Card>
      </div>

      {data.recentPRs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy size={16} className="text-accent" /> I tuoi ultimi record
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.recentPRs.map((pr) => (
              <div key={pr.id} className="flex items-center justify-between text-sm">
                <span>{pr.exerciseName}</span>
                <Badge variant="accent">
                  {pr.weightKg}kg × {pr.reps}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {data.activePlan && (
        <Link href={`/my-plan/${data.activePlan.id}`} className="block text-sm text-primary hover:underline">
          Visualizza la scheda completa →
        </Link>
      )}

      {data.pendingPlanEndSurvey && (
        <Card className="border-accent/30 bg-accent/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-5">
            <p className="flex items-center gap-2 text-sm">
              <FileCheck size={18} className="text-accent" />
              La scheda &ldquo;{data.pendingPlanEndSurvey.name}&rdquo; è terminata: compila il questionario di
              fine scheda per il tuo Personal Trainer.
            </p>
            <Button type="button" size="sm" onClick={() => setEndSurveyOpen(true)}>
              Compila
            </Button>
          </CardContent>
        </Card>
      )}

      {weeklyCheckIn && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-5">
            {weeklyCheckIn.current ? (
              <>
                <p className="flex items-center gap-2 text-sm">
                  <CheckCircle2 size={18} className="text-primary" />
                  Resoconto settimanale già inviato per questa settimana.
                </p>
                <Button type="button" variant="outline" size="sm" onClick={() => setCheckInOpen(true)}>
                  Modifica
                </Button>
              </>
            ) : (
              <>
                <p className="flex items-center gap-2 text-sm">
                  <ClipboardCheck size={18} className="text-muted-foreground" />
                  Com&apos;è andata questa settimana? Compila il resoconto per il tuo Personal Trainer.
                </p>
                <Button type="button" size="sm" onClick={() => setCheckInOpen(true)}>
                  Compila
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      )}

      <WeeklyCheckInDialog
        open={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        onSubmit={submitWeeklyCheckIn}
        submitting={submittingCheckIn}
        initial={weeklyCheckIn?.current ?? undefined}
      />

      <PlanEndSurveyDialog
        open={endSurveyOpen}
        onClose={() => setEndSurveyOpen(false)}
        onSubmit={submitEndSurvey}
        submitting={submittingEndSurvey}
        planName={data.pendingPlanEndSurvey?.name}
      />
    </div>
  );
}
