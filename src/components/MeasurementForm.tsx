"use client";

import { useState } from "react";
import { Ruler, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";

export function MeasurementForm({ onSaved }: { onSaved?: () => void }) {
  const toast = useToast();
  const [weight, setWeight] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (weight === "") {
      toast.error("Inserisci il tuo peso");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/measurements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weightKg: Number(weight) }),
      });
      if (!res.ok) throw new Error();
      toast.success("Peso registrato");
      setWeight("");
      onSaved?.();
    } catch {
      toast.error("Errore durante il salvataggio");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Ruler size={16} /> Nuova misurazione
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="flex items-end gap-3">
          <div>
            <Label className="text-xs">Peso (kg)</Label>
            <Input
              type="number"
              step="0.1"
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="w-28"
            />
          </div>
          <Button type="submit" size="sm" loading={saving}>
            <Plus size={14} /> Salva peso
          </Button>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">
          Le altre misurazioni (circonferenze, massa grassa) sono rilevate dal tuo Personal Trainer.
        </p>
      </CardContent>
    </Card>
  );
}
