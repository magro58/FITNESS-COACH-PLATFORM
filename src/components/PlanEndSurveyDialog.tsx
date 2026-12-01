"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";
import { MUSCLE_GROUPS } from "@/lib/exercise-taxonomy";

function Slider({
  label,
  scaleHint,
  value,
  onChange,
}: {
  label: string;
  scaleHint?: string;
  value: number | undefined;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span>{label}</span>
        <span className="font-medium">{value ?? "-"}</span>
      </div>
      <input
        type="range"
        min={1}
        max={10}
        value={value ?? 5}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--primary)]"
      />
      {scaleHint && <p className="mt-1 text-[11px] text-muted-foreground">{scaleHint}</p>}
    </div>
  );
}

export interface PlanEndSurveyValues {
  fatigueLevel?: number;
  fatigueMuscleGroups: string[];
  stressLevel?: number;
  painLevel?: number;
  painLocation: string;
  difficultyLevel?: number;
  notes: string;
}

export function PlanEndSurveyDialog({
  open,
  onClose,
  onSubmit,
  planName,
  submitting,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: PlanEndSurveyValues) => void;
  planName?: string;
  submitting?: boolean;
}) {
  const [values, setValues] = useState<PlanEndSurveyValues>({
    fatigueMuscleGroups: [],
    painLocation: "",
    notes: "",
  });

  function toggleMuscleGroup(group: string) {
    setValues((prev) => ({
      ...prev,
      fatigueMuscleGroups: prev.fatigueMuscleGroups.includes(group)
        ? prev.fatigueMuscleGroups.filter((g) => g !== group)
        : [...prev.fatigueMuscleGroups, group],
    }));
  }

  return (
    <Dialog open={open} onClose={onClose} title="Questionario di fine scheda" className="max-w-lg">
      <p className="mb-4 text-sm text-muted-foreground">
        Il periodo di {planName ? <>della scheda &ldquo;{planName}&rdquo; </> : "della tua scheda "}
        è terminato: raccontaci com&apos;è andata, aiuta il tuo Personal Trainer a impostare la prossima.
      </p>
      <div className="space-y-5">
        <div>
          <Slider
            label="Quanto affaticamento ti ha portato il programma?"
            value={values.fatigueLevel}
            onChange={(v) => setValues((p) => ({ ...p, fatigueLevel: v }))}
          />
          <p className="mb-1.5 mt-2 text-xs text-muted-foreground">Quali gruppi muscolari senti più affaticati?</p>
          <div className="flex flex-wrap gap-1.5">
            {MUSCLE_GROUPS.map((g) => (
              <button
                key={g.value}
                type="button"
                onClick={() => toggleMuscleGroup(g.value)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs font-medium transition",
                  values.fatigueMuscleGroups.includes(g.value)
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground"
                )}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <Slider
          label="Come è il livello di stress nelle ultime settimane?"
          scaleHint="1 = assente · 5 = normale · 10 = troppo"
          value={values.stressLevel}
          onChange={(v) => setValues((p) => ({ ...p, stressLevel: v }))}
        />

        <div>
          <Slider
            label="Dolori articolari o infortuni?"
            scaleHint="1 = nessuno · 5 = qualcuno ma di piccola entità · 10 = infortunio che compromette l'allenamento"
            value={values.painLevel}
            onChange={(v) => setValues((p) => ({ ...p, painLevel: v }))}
          />
          {values.painLevel != null && values.painLevel > 1 && (
            <div className="mt-2">
              <label className="mb-1 block text-xs text-muted-foreground">Dove?</label>
              <Input
                value={values.painLocation}
                onChange={(e) => setValues((p) => ({ ...p, painLocation: e.target.value }))}
                placeholder="Es. spalla destra, ginocchio sinistro..."
              />
            </div>
          )}
        </div>

        <Slider
          label="Difficoltà nel seguire il programma"
          scaleHint="1 = nessuna · 5 = sì, ma comunque seguito · 10 = molta"
          value={values.difficultyLevel}
          onChange={(v) => setValues((p) => ({ ...p, difficultyLevel: v }))}
        />
      </div>
      <div className="mt-5 flex justify-end gap-2 border-t border-border pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => onSubmit({ fatigueMuscleGroups: [], painLocation: "", notes: "" })}
        >
          Salta
        </Button>
        <Button type="button" loading={submitting} onClick={() => onSubmit(values)}>
          Invia e completa
        </Button>
      </div>
    </Dialog>
  );
}
