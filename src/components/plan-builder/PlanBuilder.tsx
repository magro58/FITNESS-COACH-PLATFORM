"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, horizontalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { Plus, Save, Copy, Trash2, History, MessageSquareText, Layers, RotateCcw } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Button } from "@/components/ui/Button";
import { Input, Label, Textarea, Select } from "@/components/ui/Input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { DayEditor } from "./DayEditor";
import { SortableDayTab } from "./SortableDayTab";
import { cn } from "@/lib/cn";
import {
  emptyDay,
  emptyPlan,
  emptyBuilderDayFrom,
  clientId,
  type BuilderPlan,
  type BuilderDay,
} from "@/lib/plan-builder-types";

interface StudentOption {
  studentId: string;
  profile: { displayName: string } | null;
}

export function PlanBuilder({
  mode,
  planId,
  initialPlan,
  currentVersionNumber,
  isAssigned,
  preselectStudentId,
  studentNotes,
}: {
  mode: "create" | "edit";
  planId?: string;
  initialPlan?: BuilderPlan;
  currentVersionNumber?: number;
  isAssigned?: boolean;
  preselectStudentId?: string;
  studentNotes?: Array<{ id: string; body: string; createdAt: string }>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [plan, setPlan] = useState<BuilderPlan>(
    initialPlan ?? { ...emptyPlan(), studentId: preselectStudentId ?? null }
  );
  const [version, setVersion] = useState(currentVersionNumber);
  const [assigned, setAssigned] = useState(isAssigned);
  const [activeDay, setActiveDay] = useState(0);
  const [activeWeek, setActiveWeek] = useState<"template" | number>("template");
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [saving, setSaving] = useState(false);
  const daySensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const currentDay = plan.days[activeDay];
  const currentDayName = currentDay?.name ?? "";
  const currentOverride =
    typeof activeWeek === "number"
      ? plan.weekOverrides.find((w) => w.weekNumber === activeWeek && w.templateDayName === currentDayName)
      : undefined;

  function selectDay(index: number) {
    setActiveDay(index);
    setActiveWeek("template");
  }

  function handleDayDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = plan.days.findIndex((d) => d.clientId === active.id);
    const newIndex = plan.days.findIndex((d) => d.clientId === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const movedDays = arrayMove(plan.days, oldIndex, newIndex);
    const activeDayClientId = plan.days[activeDay]?.clientId;
    setPlan((p) => ({ ...p, days: movedDays }));
    const newActiveIndex = movedDays.findIndex((d) => d.clientId === activeDayClientId);
    if (newActiveIndex !== -1) setActiveDay(newActiveIndex);
  }

  function toggleProgression(checked: boolean) {
    setPlan((p) => {
      if (!checked) return { ...p, weeklyProgressionEnabled: false };
      let weeks = p.weeklyProgressionWeeks;
      if (p.startDate && p.endDate) {
        const days = Math.round((new Date(p.endDate).getTime() - new Date(p.startDate).getTime()) / 86400000);
        if (days > 0) weeks = Math.max(1, Math.min(24, Math.round(days / 7)));
      }
      return { ...p, weeklyProgressionEnabled: true, weeklyProgressionWeeks: weeks || 4 };
    });
    setActiveWeek("template");
  }

  function forkWeek(weekNumber: number) {
    if (!currentDay) return;
    setPlan((p) => ({
      ...p,
      weekOverrides: [
        ...p.weekOverrides,
        { weekNumber, templateDayName: currentDayName, day: emptyBuilderDayFrom(currentDay) },
      ],
    }));
  }

  function restoreWeek(weekNumber: number) {
    setPlan((p) => ({
      ...p,
      weekOverrides: p.weekOverrides.filter(
        (w) => !(w.weekNumber === weekNumber && w.templateDayName === currentDayName)
      ),
    }));
  }

  function updateWeekOverrideDay(weekNumber: number, dayName: string, day: BuilderDay) {
    setPlan((p) => ({
      ...p,
      weekOverrides: p.weekOverrides.map((w) =>
        w.weekNumber === weekNumber && w.templateDayName === dayName ? { ...w, day } : w
      ),
    }));
  }

  useEffect(() => {
    fetch("/api/students")
      .then((r) => r.json())
      .then((d) => setStudents(d.students ?? []));
  }, []);

  function updateDay(index: number, day: BuilderDay) {
    setPlan((p) => ({ ...p, days: p.days.map((d, i) => (i === index ? day : d)) }));
  }

  function addDay() {
    setPlan((p) => ({ ...p, days: [...p.days, emptyDay(p.days.length)] }));
    setActiveDay(plan.days.length);
    setActiveWeek("template");
  }

  function duplicateDay(index: number) {
    const source = plan.days[index];
    const copy: BuilderDay = {
      ...source,
      clientId: clientId("day"),
      id: undefined,
      name: `${source.name} (copia)`,
      exercises: source.exercises.map((e) => ({ ...e, clientId: clientId("ex"), id: undefined })),
    };
    setPlan((p) => ({ ...p, days: [...p.days.slice(0, index + 1), copy, ...p.days.slice(index + 1)] }));
  }

  function deleteDay(index: number) {
    if (plan.days.length <= 1) {
      toast.error("La scheda deve avere almeno una giornata");
      return;
    }
    const removedName = plan.days[index]?.name;
    setPlan((p) => ({
      ...p,
      days: p.days.filter((_, i) => i !== index),
      weekOverrides: p.weekOverrides.filter((w) => w.templateDayName !== removedName),
    }));
    setActiveDay((a) => Math.max(0, a - (index <= a ? 1 : 0)));
    setActiveWeek("template");
  }

  async function save() {
    if (!plan.name.trim()) {
      toast.error("Inserisci un nome per la scheda");
      return;
    }
    if (plan.days.some((d) => !d.name.trim())) {
      toast.error("Ogni giornata deve avere un nome");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: plan.name,
        description: plan.description || null,
        goal: plan.goal || null,
        startDate: plan.startDate || null,
        endDate: plan.endDate || null,
        notes: plan.notes || null,
        isTemplate: plan.isTemplate,
        studentId: plan.studentId || null,
        days: plan.days.map((d, dIdx) => ({
          name: d.name,
          orderIndex: dIdx,
          notes: d.notes || null,
          exercises: d.exercises.map((e, eIdx) => ({ ...e, orderIndex: eIdx })),
        })),
        weeklyProgressionEnabled: plan.weeklyProgressionEnabled,
        weeklyProgressionWeeks: plan.weeklyProgressionEnabled ? plan.weeklyProgressionWeeks : null,
        weeks: plan.weeklyProgressionEnabled
          ? Array.from(new Set(plan.weekOverrides.map((w) => w.weekNumber)))
              .sort((a, b) => a - b)
              .map((weekNumber) => ({
                weekNumber,
                days: plan.weekOverrides
                  .filter((w) => w.weekNumber === weekNumber)
                  .map((w) => {
                    const templateIndex = plan.days.findIndex((d) => d.name === w.templateDayName);
                    return {
                      name: w.templateDayName,
                      orderIndex: templateIndex === -1 ? 0 : templateIndex,
                      notes: w.day.notes || null,
                      exercises: w.day.exercises.map((e, eIdx) => ({ ...e, orderIndex: eIdx })),
                    };
                  }),
              }))
          : [],
      };

      const res = await fetch(mode === "create" ? "/api/plans" : `/api/plans/${planId}`, {
        method: mode === "create" ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      toast.success(mode === "create" ? "Scheda creata" : "Scheda aggiornata");
      if (mode === "create") {
        router.push(`/plans/${data.plan.id}`);
      } else {
        setVersion(data.versionNumber ?? data.plan.currentVersionNumber);
        setAssigned(!!data.plan.studentId);
        setPlan((p) => ({ ...p, studentId: data.plan.studentId ?? null, isTemplate: data.plan.isTemplate }));
        if (data.plan.isTemplate !== payload.isTemplate) {
          toast.info("Una scheda assegnata a un allievo non può restare un template: l'ho tenuta assegnata.");
        }
        router.refresh();
      }
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Errore durante il salvataggio");
    } finally {
      setSaving(false);
    }
  }

  async function duplicatePlan() {
    if (!planId) return;
    const res = await fetch(`/api/plans/${planId}/duplicate`, { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      toast.success("Scheda duplicata");
      router.push(`/plans/${data.plan.id}`);
    } else {
      toast.error("Errore durante la duplicazione");
    }
  }

  async function deletePlan() {
    if (!planId) return;
    if (!confirm("Eliminare definitivamente questa scheda?")) return;
    const res = await fetch(`/api/plans/${planId}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Scheda eliminata");
      router.push("/plans");
    } else {
      toast.error("Errore durante l'eliminazione");
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex-1">
          <Input
            value={plan.name}
            onChange={(e) => setPlan((p) => ({ ...p, name: e.target.value }))}
            placeholder="Nome scheda (es. Forza 4 giorni)"
            className="border-none bg-transparent px-0 text-xl font-bold shadow-none focus:ring-0"
          />
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            {version && <Badge variant="outline">v{version}</Badge>}
            {assigned && <Badge variant="primary">Assegnata</Badge>}
            {plan.isTemplate && <Badge variant="accent">Template</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {mode === "edit" && (
            <>
              <Button type="button" variant="outline" size="sm" onClick={duplicatePlan}>
                <Copy size={14} /> Duplica
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={deletePlan}>
                <Trash2 size={14} /> Elimina
              </Button>
            </>
          )}
          <Button type="button" onClick={save} loading={saving}>
            <Save size={15} /> Salva scheda
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-4 pt-5 sm:grid-cols-2">
          <div>
            <Label className="text-xs">Obiettivo</Label>
            <Input
              value={plan.goal}
              onChange={(e) => setPlan((p) => ({ ...p, goal: e.target.value }))}
              placeholder="Es. Ipertrofia, forza, dimagrimento..."
            />
          </div>
          <div>
            <Label className="text-xs">Assegna ad allievo</Label>
            <Select
              value={plan.studentId ?? ""}
              onChange={(e) => setPlan((p) => ({ ...p, studentId: e.target.value || null }))}
            >
              <option value="">Nessuno (bozza / template)</option>
              {students.map((s) => (
                <option key={s.studentId} value={s.studentId}>
                  {s.profile?.displayName ?? s.studentId}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label className="text-xs">Data inizio</Label>
            <Input
              type="date"
              value={plan.startDate}
              onChange={(e) => setPlan((p) => ({ ...p, startDate: e.target.value }))}
            />
          </div>
          <div>
            <Label className="text-xs">Data fine</Label>
            <Input
              type="date"
              value={plan.endDate}
              onChange={(e) => setPlan((p) => ({ ...p, endDate: e.target.value }))}
            />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-xs">Descrizione</Label>
            <Textarea
              value={plan.description}
              onChange={(e) => setPlan((p) => ({ ...p, description: e.target.value }))}
            />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-xs">Note generali</Label>
            <Textarea value={plan.notes} onChange={(e) => setPlan((p) => ({ ...p, notes: e.target.value }))} />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={plan.isTemplate}
              onChange={(e) => setPlan((p) => ({ ...p, isTemplate: e.target.checked }))}
              className="h-4 w-4 rounded border-border"
            />
            Salva come template riutilizzabile
          </label>
        </CardContent>
      </Card>

      <Card className={cn(plan.weeklyProgressionEnabled && "border-primary/50 ring-2 ring-primary/10")}>
        <CardContent className="space-y-3 pt-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-md">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <Layers size={15} /> Programmazione a settimane
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Dividi la scheda in microcicli (settimane) e personalizza liberamente esercizi, serie,
                ripetizioni, RIR, recupero e tecniche per ciascuna, senza toccare il template né le altre
                settimane.
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={plan.weeklyProgressionEnabled}
                onChange={(e) => toggleProgression(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              Attiva
            </label>
          </div>
          {plan.weeklyProgressionEnabled && (
            <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-border pt-3 text-sm">
              <span>Durata macrociclo</span>
              <Select
                value={plan.weeklyProgressionWeeks}
                onChange={(e) =>
                  setPlan((p) => ({ ...p, weeklyProgressionWeeks: Number(e.target.value) }))
                }
                className="h-8 w-20 text-center"
              >
                {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
              <span className="text-muted-foreground">settimane</span>
            </div>
          )}
        </CardContent>
      </Card>

      {mode === "edit" && (
        <Card id="student-notes">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquareText size={16} /> Note dell&apos;allievo sulla scheda
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {!studentNotes || studentNotes.length === 0 ? (
              <p className="text-sm text-muted-foreground">L&apos;allievo non ha ancora inviato note su questa scheda.</p>
            ) : (
              studentNotes.map((n) => (
                <div key={n.id} className="rounded-md border border-border p-3">
                  <p className="mb-1 text-xs text-muted-foreground">
                    {format(new Date(n.createdAt), "d MMM yyyy 'alle' HH:mm", { locale: it })}
                  </p>
                  <p className="whitespace-pre-wrap text-sm">{n.body}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      <div>
        <DndContext id="plan-days" sensors={daySensors} collisionDetection={closestCenter} onDragEnd={handleDayDragEnd}>
          <SortableContext
            items={plan.days.map((d) => d.clientId)}
            strategy={horizontalListSortingStrategy}
          >
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {plan.days.map((day, i) => (
                <SortableDayTab
                  key={day.clientId}
                  id={day.clientId}
                  name={day.name}
                  active={i === activeDay}
                  onSelect={() => selectDay(i)}
                />
              ))}
              <Button type="button" variant="ghost" size="sm" onClick={addDay}>
                <Plus size={14} /> Giornata
              </Button>
            </div>
          </SortableContext>
        </DndContext>

        {plan.weeklyProgressionEnabled && currentDay && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveWeek("template")}
              className={cn(
                "rounded-md border px-2.5 py-1 text-[11px] font-semibold",
                activeWeek === "template"
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              Template
            </button>
            {Array.from({ length: plan.weeklyProgressionWeeks }, (_, i) => i + 1).map((weekNumber) => {
              const customized = plan.weekOverrides.some(
                (w) => w.weekNumber === weekNumber && w.templateDayName === currentDayName
              );
              return (
                <button
                  key={weekNumber}
                  type="button"
                  onClick={() => setActiveWeek(weekNumber)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold",
                    activeWeek === weekNumber
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  Sett. {weekNumber}
                  {customized && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                </button>
              );
            })}
          </div>
        )}

        {activeWeek !== "template" && plan.weeklyProgressionEnabled && (
          <div
            className={cn(
              "mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2 text-xs",
              currentOverride ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
            )}
          >
            <span>
              {currentOverride
                ? "Microciclo personalizzato: indipendente dal Template e dalle altre settimane."
                : `Settimana ${activeWeek} segue ancora il Template.`}
            </span>
            {currentOverride ? (
              <button
                type="button"
                className="flex items-center gap-1 font-semibold underline"
                onClick={() => restoreWeek(activeWeek)}
              >
                <RotateCcw size={12} /> Ripristina dal Template
              </button>
            ) : (
              <button type="button" className="font-semibold underline" onClick={() => forkWeek(activeWeek)}>
                Personalizza questa settimana
              </button>
            )}
          </div>
        )}

        {activeWeek === "template" && currentDay && (
          <Card>
            <CardContent className="pt-5">
              <div className="mb-3 flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => duplicateDay(activeDay)}>
                  <Copy size={13} /> Duplica giornata
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => deleteDay(activeDay)}>
                  <Trash2 size={13} /> Elimina giornata
                </Button>
              </div>
              <DayEditor day={currentDay} onChange={(d) => updateDay(activeDay, d)} />
            </CardContent>
          </Card>
        )}

        {typeof activeWeek === "number" && currentOverride && (
          <Card>
            <CardContent className="pt-5">
              <DayEditor
                day={currentOverride.day}
                onChange={(d) => updateWeekOverrideDay(activeWeek, currentDayName, d)}
              />
            </CardContent>
          </Card>
        )}
      </div>

      {mode === "edit" && planId && (
        <a
          href={`/plans/${planId}/history`}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary"
        >
          <History size={14} /> Visualizza storico versioni
        </a>
      )}
    </div>
  );
}
