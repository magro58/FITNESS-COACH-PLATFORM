// Rule-based analysis engine for the trainer's student-detail page —
// deliberately NOT an LLM call (no external API, no cost): a fixed set of
// thresholds over data already in the database, in the spirit of the
// auto-regulation check-in logic from the reference program (performance
// trend + RIR adherence + recovery + pain + adherence -> outcome +
// suggested action), adapted to this app's own data model.

export type InsightSeverity = "critical" | "warning" | "info";

export interface Insight {
  id: string;
  severity: InsightSeverity;
  title: string;
  message: string;
}

export interface AthleteSignals {
  volumeTrend: "in_crescita" | "in_calo" | "stabile";
  volumeChangePct: number;
  sustainability: { score: number; status: "good" | "warning" | "critical" } | null;
  recentPain: number | null;
  frequencyDeltaPct: number | null; // last week's sessions vs the prior weeks' average
  rirAdherence: { plannedAvg: number; actualAvg: number; sampleSize: number } | null;
  sessionsConsidered: number;
}

const SEVERITY_RANK: Record<InsightSeverity, number> = { critical: 0, warning: 1, info: 2 };

export function generateInsights(signals: AthleteSignals): Insight[] {
  const insights: Insight[] = [];

  if (signals.sessionsConsidered === 0) {
    return [
      {
        id: "no-data",
        severity: "info",
        title: "Dati insufficienti",
        message: "Non ci sono ancora abbastanza allenamenti completati per un'analisi affidabile.",
      },
    ];
  }

  if (signals.recentPain != null && signals.recentPain >= 7) {
    insights.push({
      id: "high-pain",
      severity: "critical",
      title: "Dolore elevato segnalato",
      message: `L'allievo ha segnalato un livello di dolore medio di ${signals.recentPain.toFixed(1)}/10 nei resoconti settimanali più recenti. Valuta di modificare gli esercizi o il carico sui distretti coinvolti prima di procedere con la progressione.`,
    });
  }

  if (signals.sustainability && signals.sustainability.status === "critical") {
    insights.push({
      id: "sustainability-critical",
      severity: "critical",
      title: "Sostenibilità del programma critica",
      message: `Il punteggio di sostenibilità è al ${signals.sustainability.score}%: energia, sonno e recupero percepiti sono bassi rispetto a fatica e stress. Valuta una settimana di scarico (deload) o una riduzione del volume.`,
    });
  } else if (signals.sustainability && signals.sustainability.status === "warning") {
    insights.push({
      id: "sustainability-warning",
      severity: "warning",
      title: "Sostenibilità da monitorare",
      message: `Il punteggio di sostenibilità è al ${signals.sustainability.score}%. Tienilo d'occhio nelle prossime settimane: se continua a calare insieme al volume, considera un deload pianificato.`,
    });
  }

  if (signals.rirAdherence && signals.rirAdherence.sampleSize >= 4) {
    const delta = signals.rirAdherence.actualAvg - signals.rirAdherence.plannedAvg;
    if (delta <= -1.5) {
      insights.push({
        id: "rir-too-hard",
        severity: "warning",
        title: "L'allievo si spinge oltre il RIR prescritto",
        message: `In media le serie vengono chiuse a RIR ${signals.rirAdherence.actualAvg.toFixed(1)} contro un RIR target di ${signals.rirAdherence.plannedAvg.toFixed(1)}: l'allievo si avvicina al cedimento più del previsto. Monitora l'accumulo di fatica nelle prossime sessioni.`,
      });
    } else if (delta >= 2) {
      insights.push({
        id: "rir-too-easy",
        severity: "info",
        title: "Margine rispetto al cedimento superiore al previsto",
        message: `In media le serie vengono chiuse a RIR ${signals.rirAdherence.actualAvg.toFixed(1)} contro un RIR target di ${signals.rirAdherence.plannedAvg.toFixed(1)}: il carico potrebbe essere troppo leggero per lo stimolo desiderato.`,
      });
    }
  }

  if (signals.frequencyDeltaPct != null && signals.frequencyDeltaPct <= -40) {
    insights.push({
      id: "frequency-drop",
      severity: "warning",
      title: "Calo nella frequenza di allenamento",
      message: `Gli allenamenti completati nell'ultima settimana sono il ${Math.round(100 + signals.frequencyDeltaPct)}% della media delle settimane precedenti. Verifica con l'allievo se ci sono ostacoli pratici o di motivazione.`,
    });
  }

  if (
    signals.volumeTrend === "in_crescita" &&
    (!signals.sustainability || signals.sustainability.status === "good") &&
    (signals.recentPain == null || signals.recentPain < 5)
  ) {
    insights.push({
      id: "progressing-well",
      severity: "info",
      title: "Programma ben tollerato",
      message: `Il volume è in crescita (${signals.volumeChangePct > 0 ? "+" : ""}${signals.volumeChangePct}%) senza segnali di affaticamento o dolore eccessivo. Puoi valutare un piccolo incremento di volume o intensità nella prossima mesociclo.`,
    });
  } else if (signals.volumeTrend === "in_calo" && signals.volumeChangePct < -15) {
    insights.push({
      id: "volume-drop",
      severity: "warning",
      title: "Calo del volume di allenamento",
      message: `Il volume totale è calato del ${Math.abs(signals.volumeChangePct)}% rispetto al periodo precedente. Se non è un deload programmato, indaga la causa (recupero, aderenza, difficoltà del programma).`,
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: "stable",
      severity: "info",
      title: "Situazione stabile",
      message: "Nessun segnale particolare da monitorare: l'allievo prosegue il programma senza criticità evidenti.",
    });
  }

  return insights.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]).slice(0, 5);
}
