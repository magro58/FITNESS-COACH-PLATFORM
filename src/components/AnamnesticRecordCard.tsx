"use client";

import { useEffect, useState } from "react";
import { FileHeart, Save, Ruler, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";

interface Anamnesis {
  pathologies: string | null;
  injuries: string | null;
  allergies: string | null;
  medications: string | null;
  notes: string | null;
}

const ANAMNESIS_FIELDS: Array<{ key: keyof Anamnesis; label: string; placeholder: string }> = [
  { key: "pathologies", label: "Patologie pregresse", placeholder: "Es. ipertensione, problemi cardiaci..." },
  { key: "injuries", label: "Infortuni", placeholder: "Es. lesione al menisco destro (2023)..." },
  { key: "allergies", label: "Allergie", placeholder: "Es. nessuna nota..." },
  { key: "medications", label: "Farmaci", placeholder: "Es. nessuno in corso..." },
  { key: "notes", label: "Note generali", placeholder: "Altre informazioni rilevanti..." },
];

const MEASUREMENT_FIELDS: Array<{ key: string; label: string; suffix: string }> = [
  { key: "weightKg", label: "Peso", suffix: "kg" },
  { key: "bodyFatPct", label: "Massa grassa", suffix: "%" },
  { key: "chestCm", label: "Torace", suffix: "cm" },
  { key: "waistCm", label: "Vita", suffix: "cm" },
  { key: "hipsCm", label: "Fianchi", suffix: "cm" },
  { key: "armCm", label: "Braccio", suffix: "cm" },
  { key: "thighCm", label: "Coscia", suffix: "cm" },
];

export function AnamnesticRecordCard({ studentId }: { studentId: string }) {
  const toast = useToast();
  const [anamnesis, setAnamnesis] = useState<Anamnesis | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [measurementValues, setMeasurementValues] = useState<Record<string, string>>({});
  const [savingMeasurement, setSavingMeasurement] = useState(false);

  useEffect(() => {
    fetch(`/api/students/${studentId}/anamnesis`)
      .then((r) => r.json())
      .then((data) => {
        setAnamnesis(
          data.anamnesis ?? { pathologies: "", injuries: "", allergies: "", medications: "", notes: "" }
        );
        setLoaded(true);
      });
  }, [studentId]);

  async function saveAnamnesis() {
    if (!anamnesis) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/students/${studentId}/anamnesis`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(anamnesis),
      });
      if (!res.ok) throw new Error();
      toast.success("Cartella anamnestica salvata");
    } catch {
      toast.error("Errore durante il salvataggio");
    } finally {
      setSaving(false);
    }
  }

  async function saveMeasurement(e: React.FormEvent) {
    e.preventDefault();
    const payload = Object.fromEntries(
      Object.entries(measurementValues)
        .filter(([, v]) => v !== "")
        .map(([k, v]) => [k, Number(v)])
    );
    if (Object.keys(payload).length === 0) {
      toast.error("Inserisci almeno un valore");
      return;
    }
    setSavingMeasurement(true);
    try {
      const res = await fetch(`/api/students/${studentId}/measurements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error();
      toast.success("Valutazione fisica registrata");
      setMeasurementValues({});
    } catch {
      toast.error("Errore durante il salvataggio");
    } finally {
      setSavingMeasurement(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileHeart size={16} /> Cartella anamnestica
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {!loaded && <Skeleton className="h-40" />}
        {loaded && anamnesis && (
          <>
            <div className="space-y-3">
              {ANAMNESIS_FIELDS.map((f) => (
                <div key={f.key}>
                  <Label className="text-xs">{f.label}</Label>
                  <Textarea
                    rows={2}
                    value={anamnesis[f.key] ?? ""}
                    placeholder={f.placeholder}
                    onChange={(e) => setAnamnesis((prev) => (prev ? { ...prev, [f.key]: e.target.value } : prev))}
                  />
                </div>
              ))}
              <Button type="button" size="sm" loading={saving} onClick={saveAnamnesis}>
                <Save size={14} /> Salva cartella anamnestica
              </Button>
            </div>

            <div className="border-t border-border pt-4">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Ruler size={14} /> Nuova valutazione fisica
              </p>
              <form onSubmit={saveMeasurement} className="space-y-3">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {MEASUREMENT_FIELDS.map((f) => (
                    <div key={f.key}>
                      <Label className="text-xs">
                        {f.label} ({f.suffix})
                      </Label>
                      <Input
                        type="number"
                        step="0.1"
                        value={measurementValues[f.key] ?? ""}
                        onChange={(e) => setMeasurementValues((v) => ({ ...v, [f.key]: e.target.value }))}
                      />
                    </div>
                  ))}
                </div>
                <Button type="submit" size="sm" variant="outline" loading={savingMeasurement}>
                  <Plus size={14} /> Salva valutazione
                </Button>
              </form>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
