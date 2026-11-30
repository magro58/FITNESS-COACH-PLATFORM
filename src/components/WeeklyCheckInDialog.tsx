"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";

const FIELDS: Array<{ key: "energy" | "sleepQuality" | "pain" | "recovery"; label: string }> = [
  { key: "energy", label: "Energia generale" },
  { key: "sleepQuality", label: "Qualità del riposo" },
  { key: "pain", label: "Dolori muscolari/articolari" },
  { key: "recovery", label: "Recupero percepito" },
];

export function WeeklyCheckInDialog({
  open,
  onClose,
  onSubmit,
  submitting,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: Record<string, number | string>) => void;
  submitting?: boolean;
  initial?: Partial<Record<"energy" | "sleepQuality" | "pain" | "recovery", number | null>> & { notes?: string | null };
}) {
  const [values, setValues] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    const out: Record<string, number> = {};
    for (const f of FIELDS) {
      const v = initial?.[f.key];
      if (v != null) out[f.key] = v;
    }
    setValues(out);
    setNotes(initial?.notes ?? "");
    // Re-sync only when the dialog opens, not on every `initial` reference change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Dialog open={open} onClose={onClose} title="Resoconto settimanale">
      <p className="mb-4 text-sm text-muted-foreground">
        Un riepilogo generale di come è andata questa settimana di allenamento, per il tuo Personal Trainer.
      </p>
      <div className="space-y-4">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <div className="mb-1 flex justify-between text-sm">
              <span>{f.label}</span>
              <span className="font-medium">{values[f.key] ?? "-"}</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={values[f.key] ?? 5}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: Number(e.target.value) }))}
              className="w-full accent-[var(--primary)]"
            />
          </div>
        ))}
        <div>
          <p className="mb-1 text-sm">Note (facoltative)</p>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Come ti sei sentito questa settimana?"
          />
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Annulla
        </Button>
        <Button type="button" loading={submitting} onClick={() => onSubmit({ ...values, notes })}>
          Invia resoconto
        </Button>
      </div>
    </Dialog>
  );
}
