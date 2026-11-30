"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { TrendingUp, TrendingDown, Minus, Trophy, Activity, BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Select } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/cn";
import { sustainabilityStatus } from "@/lib/sustainability";

interface AnalyticsData {
  summary: {
    totalSessions: number;
    totalVolume: number;
    volumeChangePct: number;
    trend: "in_crescita" | "in_calo" | "stabile";
    avgSessionsPerWeek: number;
    recentPRCount: number;
  };
  setsByMuscleGroup: Array<{ muscleGroup: string; sets: number }>;
  volumeByMuscleGroup: Array<{ date: string; volume: number }>;
  targetMuscleGroup: string | null;
  targetMuscleGroupValue: string | null;
  availableMuscleGroups: Array<{ value: string; label: string }>;
  loadProgression: Array<{ date: string; weightKg: number; reps: number }>;
  targetExercise: string | null;
  availableExercises: string[];
  personalRecords: Array<{ id: string; exerciseName: string; weightKg: number; reps: number; achievedAt: string }>;
  bodyMeasurements: Array<{ id: string; weightKg: number | null; recordedAt: string }>;
  fatigueEntries: Array<{ id: string; fatigue: number | null; energy: number | null; recovery: number | null; recordedAt: string }>;
  sustainability: { score: number; label: string; entryCount: number } | null;
}

const PERIODS = [
  { value: "7", label: "Ultimi 7 giorni" },
  { value: "30", label: "Ultimi 30 giorni" },
  { value: "90", label: "Ultimi 90 giorni" },
  { value: "all", label: "Tutto il periodo" },
];

const CHART_COLOR = "#16a34a";
const CHART_COLOR_2 = "#ff5a1f";

// Fixed categorical order (CVD-safe in both light and dark), one slot per
// muscle group shown directly; anything past the 6th slot folds into "Altro".
const MUSCLE_GROUP_PALETTE_LIGHT = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17"];
const MUSCLE_GROUP_PALETTE_DARK = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23"];
const OTHER_SLICE_COLOR_LIGHT = "#9aa4b2";
const OTHER_SLICE_COLOR_DARK = "#666666";

const MAX_PIE_SLICES = 6;

function foldIntoTopSlices(items: Array<{ muscleGroup: string; sets: number }>) {
  if (items.length <= MAX_PIE_SLICES) return items;
  const top = items.slice(0, MAX_PIE_SLICES);
  const rest = items.slice(MAX_PIE_SLICES);
  const otherSets = rest.reduce((a, b) => a + b.sets, 0);
  return [...top, { muscleGroup: "Altro", sets: otherSets }];
}

export function AthleteAnalytics({ studentId }: { studentId: string }) {
  const [period, setPeriod] = useState("30");
  const [exercise, setExercise] = useState("");
  const [muscleGroup, setMuscleGroup] = useState("");
  const [data, setData] = useState<AnalyticsData | null>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const muscleGroupPalette = isDark ? MUSCLE_GROUP_PALETTE_DARK : MUSCLE_GROUP_PALETTE_LIGHT;
  const otherSliceColor = isDark ? OTHER_SLICE_COLOR_DARK : OTHER_SLICE_COLOR_LIGHT;

  useEffect(() => {
    const qs = new URLSearchParams({ period });
    if (exercise) qs.set("exercise", exercise);
    if (muscleGroup) qs.set("muscleGroup", muscleGroup);
    fetch(`/api/analytics/${studentId}?${qs.toString()}`)
      .then((r) => r.json())
      .then(setData);
  }, [studentId, period, exercise, muscleGroup]);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3 sm:flex">
        <CardTitle className="flex items-center gap-2">
          <BarChart3 size={16} /> Analisi e progressi
        </CardTitle>
        <Select value={period} onChange={(e) => setPeriod(e.target.value)} className="w-auto text-xs">
          {PERIODS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </Select>
      </CardHeader>
      <CardContent className="space-y-6">
        {!data && <Skeleton className="h-64" />}

        {data && data.summary.totalSessions === 0 && (
          <EmptyState
            icon={<Activity size={28} />}
            title="Ancora nessun dato"
            description="I grafici appariranno non appena verranno completati i primi allenamenti."
          />
        )}

        {data && data.summary.totalSessions > 0 && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label="Allenamenti" value={String(data.summary.totalSessions)} />
              <StatTile label="Tonnellaggio totale" value={`${data.summary.totalVolume.toLocaleString("it-IT")} kg`} />
              <StatTile
                label="Trend"
                value={
                  data.summary.trend === "in_crescita"
                    ? "In crescita"
                    : data.summary.trend === "in_calo"
                      ? "In calo"
                      : "Stabile"
                }
                icon={
                  data.summary.trend === "in_crescita" ? (
                    <TrendingUp size={14} className="text-primary" />
                  ) : data.summary.trend === "in_calo" ? (
                    <TrendingDown size={14} className="text-danger" />
                  ) : (
                    <Minus size={14} className="text-muted-foreground" />
                  )
                }
                sub={`${data.summary.volumeChangePct > 0 ? "+" : ""}${data.summary.volumeChangePct}% vs periodo precedente`}
              />
              <StatTile label="Nuovi record" value={String(data.summary.recentPRCount)} icon={<Trophy size={14} className="text-accent" />} />
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">Tonnellaggio nel tempo — {data.targetMuscleGroup ?? "—"}</p>
                {data.availableMuscleGroups.length > 0 && (
                  <Select
                    value={muscleGroup || data.targetMuscleGroupValue || ""}
                    onChange={(e) => setMuscleGroup(e.target.value)}
                    className="w-auto text-xs"
                  >
                    {data.availableMuscleGroups.map((g) => (
                      <option key={g.value} value={g.value}>
                        {g.label}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
              {data.volumeByMuscleGroup.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={data.volumeByMuscleGroup}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
                    <Line type="monotone" dataKey="volume" stroke={CHART_COLOR} strokeWidth={2} dot={{ r: 3 }} name="Tonnellaggio (kg)" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Nessun dato per questo gruppo muscolare nel periodo selezionato.
                </p>
              )}
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">Andamento del carico</p>
                {data.availableExercises.length > 0 && (
                  <Select
                    value={exercise || data.targetExercise || ""}
                    onChange={(e) => setExercise(e.target.value)}
                    className="w-auto text-xs"
                  >
                    {data.availableExercises.map((ex) => (
                      <option key={ex} value={ex}>
                        {ex}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
              {data.loadProgression.length > 0 ? (
                <>
                  <p className="mb-2 text-xs text-muted-foreground">
                    Carico massimo registrato dall&apos;allievo in ciascuna sessione (il peso più alto fra le serie svolte).
                  </p>
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={data.loadProgression}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                        formatter={(value, _name, item) => [`${value} kg × ${item.payload.reps} rip.`, "Carico"]}
                      />
                      <Line type="monotone" dataKey="weightKg" stroke={CHART_COLOR_2} strokeWidth={2} dot={{ r: 3 }} name="Carico (kg)" />
                    </LineChart>
                  </ResponsiveContainer>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Nessun dato per questo esercizio.</p>
              )}
            </div>

            {data.setsByMuscleGroup.length > 0 && (
              <MuscleGroupPie
                data={data.setsByMuscleGroup}
                palette={muscleGroupPalette}
                otherColor={otherSliceColor}
              />
            )}

            {data.bodyMeasurements.length > 1 && (
              <div>
                <p className="mb-2 text-sm font-medium">Peso corporeo</p>
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart
                    data={data.bodyMeasurements.map((m) => ({
                      date: m.recordedAt.slice(0, 10),
                      weight: m.weightKg,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis domain={["auto", "auto"]} tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
                    <Line type="monotone" dataKey="weight" stroke={CHART_COLOR} strokeWidth={2} dot={{ r: 3 }} name="Peso (kg)" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {data.sustainability && <SustainabilityMeter sustainability={data.sustainability} />}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function StatTile({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 flex items-center gap-1 text-lg font-bold")}>
        {icon}
        {value}
      </p>
      {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

function MuscleGroupPie({
  data,
  palette,
  otherColor,
}: {
  data: Array<{ muscleGroup: string; sets: number }>;
  palette: string[];
  otherColor: string;
}) {
  const slices = foldIntoTopSlices(data);
  const total = slices.reduce((a, b) => a + b.sets, 0);
  if (total === 0) return null;

  const colorFor = (muscleGroup: string, index: number) =>
    muscleGroup === "Altro" ? otherColor : palette[index % palette.length];

  return (
    <div>
      <p className="mb-1 text-sm font-medium">Volume per gruppo muscolare</p>
      <p className="mb-2 text-xs text-muted-foreground">
        Quota di serie svolte per ciascun gruppo muscolare, su tutta la storia dell&apos;allievo. Non risente dei
        filtri degli altri grafici.
      </p>
      <ResponsiveContainer width="100%" height={280}>
        <PieChart>
          <Pie
            data={slices}
            dataKey="sets"
            nameKey="muscleGroup"
            innerRadius={60}
            outerRadius={95}
            paddingAngle={2}
            labelLine={false}
            label={({ percent }: { percent?: number }) =>
              percent && percent >= 0.08 ? `${Math.round(percent * 100)}%` : ""
            }
          >
            {slices.map((s, i) => (
              <Cell key={s.muscleGroup} fill={colorFor(s.muscleGroup, i)} stroke="var(--card)" strokeWidth={2} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
            formatter={(value, name) => [`${value} serie (${Math.round((Number(value) / total) * 100)}%)`, name]}
          />
          <Legend
            verticalAlign="bottom"
            height={48}
            formatter={(value: string) => <span style={{ color: "var(--muted-foreground)", fontSize: 12 }}>{value}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

function SustainabilityMeter({
  sustainability,
}: {
  sustainability: { score: number; label: string; entryCount: number };
}) {
  const status = sustainabilityStatus(sustainability.score);
  const color = status === "good" ? "var(--primary)" : status === "warning" ? "var(--warning)" : "var(--danger)";

  return (
    <div>
      <p className="mb-1 text-sm font-medium">Sostenibilità del programma</p>
      <p className="mb-3 text-xs text-muted-foreground">
        Media percentile delle risposte al questionario post-allenamento ({sustainability.entryCount}{" "}
        question{sustainability.entryCount === 1 ? "ario" : "ari"} compilati nel periodo).
      </p>
      <div className="flex items-center gap-4">
        <span className="text-3xl font-bold tabular-nums" style={{ color }}>
          {sustainability.score}%
        </span>
        <div className="flex-1">
          <p className="mb-1 text-xs font-medium" style={{ color }}>
            {sustainability.label}
          </p>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full"
              style={{ width: `${sustainability.score}%`, background: color }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
