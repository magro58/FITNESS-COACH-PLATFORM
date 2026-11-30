"use client";

import { useEffect, useState } from "react";
import { Sparkles, AlertTriangle, Info, OctagonAlert, type LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

interface Insight {
  id: string;
  severity: "critical" | "warning" | "info";
  title: string;
  message: string;
}

const SEVERITY_STYLE: Record<Insight["severity"], { color: string; icon: LucideIcon }> = {
  critical: { color: "var(--danger)", icon: OctagonAlert },
  warning: { color: "var(--warning)", icon: AlertTriangle },
  info: { color: "var(--primary)", icon: Info },
};

export function AthleteInsights({ studentId }: { studentId: string }) {
  const [insights, setInsights] = useState<Insight[] | null>(null);

  useEffect(() => {
    fetch(`/api/students/${studentId}/insights`)
      .then((r) => r.json())
      .then((data) => setInsights(data.insights ?? []))
      .catch(() => setInsights([]));
  }, [studentId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles size={16} /> Analisi e suggerimenti
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {!insights && <Skeleton className="h-20" />}
        {insights?.map((insight) => {
          const style = SEVERITY_STYLE[insight.severity];
          const Icon = style.icon;
          return (
            <div key={insight.id} className="flex gap-3 rounded-md border border-border p-3">
              <Icon size={18} className="mt-0.5 shrink-0" style={{ color: style.color }} />
              <div className="min-w-0">
                <p className="text-sm font-medium" style={{ color: style.color }}>
                  {insight.title}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">{insight.message}</p>
              </div>
            </div>
          );
        })}
        <p className="pt-1 text-[11px] text-muted-foreground">
          Analisi generata automaticamente da regole statistiche sui dati dell&apos;allievo — non sostituisce il
          giudizio professionale del Personal Trainer.
        </p>
      </CardContent>
    </Card>
  );
}
