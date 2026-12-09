"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { PlayCircle, Video, Send, MessageSquareText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

interface PlanExercise {
  id: string;
  customName: string;
  muscleGroup: string | null;
  sets: number | null;
  reps: string | null;
  rir: number | null;
  restSeconds: number | null;
  videoUrl: string | null;
  technicalNotes: string | null;
}

interface PlanDay {
  id: string;
  name: string;
  notes: string | null;
  exercises: PlanExercise[];
  currentWeek?: number | null;
  totalWeeks?: number | null;
}

interface PlanNoteEntry {
  id: string;
  body: string;
  createdAt: string;
}

interface PlanData {
  id: string;
  name: string;
  description: string | null;
  goal: string | null;
  notes: string | null;
  currentVersionNumber: number;
  versions: Array<{ days: PlanDay[] }>;
  studentNotes: PlanNoteEntry[];
}

export default function MyPlanDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const [plan, setPlan] = useState<PlanData | null>(null);
  const [error, setError] = useState(false);
  const [startingDayId, setStartingDayId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [sendingNote, setSendingNote] = useState(false);

  useEffect(() => {
    fetch(`/api/plans/${params.id}`)
      .then(async (r) => {
        if (!r.ok) return setError(true);
        const d = await r.json();
        setPlan(d.plan);
      })
      .catch(() => setError(true));
  }, [params.id]);

  async function startDay(dayId: string) {
    setStartingDayId(dayId);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error();
      router.push(`/train/${data.session.id}`);
    } catch {
      toast.error("Errore durante l'avvio dell'allenamento");
      setStartingDayId(null);
    }
  }

  async function sendNote() {
    if (!plan || !noteDraft.trim()) return;
    setSendingNote(true);
    try {
      const res = await fetch(`/api/plans/${plan.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: noteDraft.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPlan((p) => (p ? { ...p, studentNotes: [data.note, ...p.studentNotes] } : p));
      setNoteDraft("");
      toast.success("Nota inviata al tuo PT");
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Errore durante l'invio");
    } finally {
      setSendingNote(false);
    }
  }

  if (error) return <EmptyState title="Scheda non trovata" description="Non hai accesso a questa scheda." />;
  if (!plan) return <Skeleton className="h-96" />;

  const days = plan.versions[0]?.days ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-in">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{plan.name}</h1>
        <p className="text-sm text-muted-foreground">{plan.goal}</p>
        {plan.description && <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>}
        <Badge variant="outline" className="mt-2">
          v{plan.currentVersionNumber}
        </Badge>
      </div>

      {days.map((day) => (
        <Card key={day.id}>
          <CardContent className="space-y-3 pt-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <p className="font-semibold">{day.name}</p>
                {day.currentWeek != null && day.totalWeeks != null && (
                  <Badge variant="accent">
                    Settimana {day.currentWeek} di {day.totalWeeks}
                  </Badge>
                )}
              </div>
              <Button size="sm" loading={startingDayId === day.id} onClick={() => startDay(day.id)}>
                <PlayCircle size={15} /> Inizia
              </Button>
            </div>
            {day.notes && <p className="text-sm text-muted-foreground">{day.notes}</p>}
            <div className="space-y-2">
              {day.exercises.map((ex) => (
                <div key={ex.id} className="rounded-md border border-border p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{ex.customName}</p>
                    {ex.muscleGroup && <Badge variant="outline">{ex.muscleGroup}</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {ex.sets ?? "-"}×{ex.reps ?? "-"}
                    {ex.rir != null ? ` · RIR ${ex.rir}` : ""}
                    {ex.restSeconds ? ` · Recupero ${ex.restSeconds}s` : ""}
                  </p>
                  {ex.technicalNotes && (
                    <p className="mt-1 text-xs text-muted-foreground">{ex.technicalNotes}</p>
                  )}
                  {ex.videoUrl && (
                    <div className="mt-1.5">
                      <a
                        href={ex.videoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        <Video size={12} /> Video
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}

      <Card id="student-notes">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquareText size={16} /> Note per il tuo PT
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Textarea
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Scrivi una nota sulla scheda per il tuo Personal Trainer..."
              rows={3}
            />
            <div className="flex justify-end">
              <Button size="sm" loading={sendingNote} disabled={!noteDraft.trim()} onClick={sendNote}>
                <Send size={14} /> Invia nota
              </Button>
            </div>
          </div>

          {plan.studentNotes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Non hai ancora inviato note su questa scheda.</p>
          ) : (
            <div className="space-y-2">
              {plan.studentNotes.map((n) => (
                <div key={n.id} className="rounded-md border border-border p-3">
                  <p className="mb-1 text-xs text-muted-foreground">
                    {format(new Date(n.createdAt), "d MMM yyyy 'alle' HH:mm", { locale: it })}
                  </p>
                  <p className="whitespace-pre-wrap text-sm">{n.body}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
