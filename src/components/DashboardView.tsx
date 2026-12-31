import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Flame,
  Route,
  Target,
} from 'lucide-react';
import type { Modality, PeriodType, Workout } from '../types';
import {
  countUniqueDays,
  formatKm,
  getPeriodWindow,
  MONTH_NAMES_SHORT,
} from '../utils/dates';
import { exportPeriodExcel, exportPeriodPDF } from '../utils/exports';

interface DashboardViewProps {
  year: number;
  workouts: Workout[];
  modalities: Modality[];
  userName: string;
  isDark: boolean;
}

const PERIOD_TABS: { id: PeriodType; label: string }[] = [
  { id: 'mensal', label: 'Mensal' },
  { id: 'trimestral', label: 'Trimestral' },
  { id: 'semestral', label: 'Semestral' },
  { id: 'anual', label: 'Anual' },
];

export function DashboardView({
  year,
  workouts,
  modalities,
  userName,
  isDark,
}: DashboardViewProps) {
  const now = new Date();
  const [period, setPeriod] = useState<PeriodType>('mensal');
  const [monthIdx, setMonthIdx] = useState<number>(now.getMonth() + 1);
  const [quarterIdx, setQuarterIdx] = useState<number>(Math.floor(now.getMonth() / 3) + 1);
  const [semesterIdx, setSemesterIdx] = useState<number>(now.getMonth() < 6 ? 1 : 2);

  const yearWorkouts = useMemo(
    () => workouts.filter((w) => w.year === year),
    [workouts, year],
  );

  const periodWindow = useMemo(
    () => getPeriodWindow(period, year, monthIdx, quarterIdx, semesterIdx),
    [period, year, monthIdx, quarterIdx, semesterIdx],
  );

  const periodWorkouts = useMemo(() => {
    const allowedMonths = new Set(periodWindow.months);
    return yearWorkouts.filter((w) => allowedMonths.has(w.month));
  }, [yearWorkouts, periodWindow.months]);

  const uniqueDays = useMemo(() => countUniqueDays(periodWorkouts), [periodWorkouts]);
  const annualUniqueDays = useMemo(() => countUniqueDays(yearWorkouts), [yearWorkouts]);
  const totalKm = useMemo(
    () => periodWorkouts.reduce((sum, w) => sum + (w.distanceKm || 0), 0),
    [periodWorkouts],
  );
  const consistencyPct =
    periodWindow.totalDays > 0
      ? Math.round((uniqueDays / periodWindow.totalDays) * 100)
      : 0;

  // Active modalities present in the period or defaults
  const chartModalities = useMemo(() => {
    const byName = new Map<string, { name: string; color: string; count: number; km: number }>();
    for (const m of modalities) {
      byName.set(m.name, { name: m.name, color: m.color, count: 0, km: 0 });
    }
    for (const w of periodWorkouts) {
      const existing = byName.get(w.modalityName) || {
        name: w.modalityName,
        color: w.modalityColor || '#6366F1',
        count: 0,
        km: 0,
      };
      existing.count += 1;
      existing.km += w.distanceKm || 0;
      byName.set(w.modalityName, existing);
    }
    return Array.from(byName.values()).sort((a, b) => b.count - a.count);
  }, [modalities, periodWorkouts]);

  // Chart data: weekly buckets for Mensal, monthly buckets for Trimestral/Semestral/Anual
  const chartData = useMemo(() => {
    if (period === 'mensal') {
      const buckets: Record<string, string | number>[] = [
        { label: 'Sem 1' },
        { label: 'Sem 2' },
        { label: 'Sem 3' },
        { label: 'Sem 4' },
        { label: 'Sem 5' },
      ];
      for (const b of buckets) {
        for (const m of chartModalities) b[m.name] = 0;
      }
      for (const w of periodWorkouts) {
        const day = Number(w.date.split('-')[2]) || 1;
        const weekIdx = Math.min(4, Math.floor((day - 1) / 7));
        buckets[weekIdx][w.modalityName] = Number(buckets[weekIdx][w.modalityName] || 0) + 1;
      }
      // Trim empty Sem 5 if no workouts in days 29-31 and month <= 28 days
      const hasSem5 = chartModalities.some((m) => Number(buckets[4][m.name]) > 0);
      return hasSem5 ? buckets : buckets.slice(0, 4);
    }

    return periodWindow.months.map((mNum) => {
      const row: Record<string, string | number> = {
        label: MONTH_NAMES_SHORT[mNum - 1],
      };
      for (const m of chartModalities) row[m.name] = 0;
      for (const w of periodWorkouts) {
        if (w.month === mNum) {
          row[w.modalityName] = Number(row[w.modalityName] || 0) + 1;
        }
      }
      return row;
    });
  }, [period, periodWindow.months, periodWorkouts, chartModalities]);

  const navigatePeriod = (dir: -1 | 1) => {
    if (period === 'mensal') {
      setMonthIdx((prev) => Math.max(1, Math.min(12, prev + dir)));
    } else if (period === 'trimestral') {
      setQuarterIdx((prev) => Math.max(1, Math.min(4, prev + dir)));
    } else if (period === 'semestral') {
      setSemesterIdx((prev) => (prev === 1 && dir === 1 ? 2 : prev === 2 && dir === -1 ? 1 : prev));
    }
  };

  const canGoPrev =
    (period === 'mensal' && monthIdx > 1) ||
    (period === 'trimestral' && quarterIdx > 1) ||
    (period === 'semestral' && semesterIdx > 1);

  const canGoNext =
    (period === 'mensal' && monthIdx < 12) ||
    (period === 'trimestral' && quarterIdx < 4) ||
    (period === 'semestral' && semesterIdx < 2);

  const buildExportPayload = () => ({
    userName,
    periodLabel: periodWindow.label,
    periodSlug: `${period}-${year}-${periodWindow.shortLabel.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`,
    totalDaysInPeriod: periodWindow.totalDays,
    year,
    workouts: periodWorkouts,
    annualUniqueDays,
  });

  const maxModalityCount = Math.max(1, ...chartModalities.map((m) => m.count));

  return (
    <div className="space-y-5">
      {/* Period Switcher + Export Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="grid grid-cols-4 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80">
          {PERIOD_TABS.map((tab) => {
            const active = period === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriod(tab.id)}
                className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Desktop export buttons */}
        <div className="hidden sm:flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportPeriodPDF(buildExportPayload())}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-red-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer shadow-xs"
          >
            <FileText className="w-4 h-4 text-red-500" />
            Exportar PDF
          </button>
          <button
            type="button"
            onClick={() => exportPeriodExcel(buildExportPayload())}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer shadow-xs"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
            Exportar Excel (.xlsx)
          </button>
        </div>
      </div>

      {/* Period Navigator */}
      <div className="flex items-center justify-center gap-4">
        {period !== 'anual' ? (
          <>
            <button
              type="button"
              disabled={!canGoPrev}
              onClick={() => navigatePeriod(-1)}
              aria-label="Período anterior"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white min-w-[190px] text-center">
              {periodWindow.label}
            </h2>
            <button
              type="button"
              disabled={!canGoNext}
              onClick={() => navigatePeriod(1)}
              aria-label="Próximo período"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        ) : (
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Resumo Anual — {year}
          </h2>
        )}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-slate-400 mb-1.5">
            <Flame className="w-4 h-4 text-emerald-500" />
            <span className="text-[11px] font-medium">Treinos</span>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {periodWorkouts.length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {uniqueDays} {uniqueDays === 1 ? 'dia ativo' : 'dias ativos'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-slate-400 mb-1.5">
            <Target className="w-4 h-4 text-indigo-500" />
            <span className="text-[11px] font-medium">Consistência</span>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {consistencyPct}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            de {periodWindow.totalDays} dias
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-slate-400 mb-1.5">
            <Route className="w-4 h-4 text-amber-500" />
            <span className="text-[11px] font-medium">Corrida / km</span>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatKm(totalKm)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            km no período
          </p>
        </div>
      </div>

      {/* Main Chart + Modality Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {period === 'mensal' ? 'Treinos por Semana' : 'Treinos por Mês'}
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              {chartModalities.slice(0, 5).map((m) => (
                <span
                  key={m.name}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: m.color }}
                  />
                  {m.name}
                </span>
              ))}
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={isDark ? '#1E293B' : '#E2E8F0'}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)' }}
                  contentStyle={{
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: isDark ? '#F8FAFC' : '#0F172A',
                  }}
                />
                {chartModalities.map((m, idx) => (
                  <Bar
                    key={m.name}
                    dataKey={m.name}
                    stackId="a"
                    fill={m.color}
                    radius={
                      idx === chartModalities.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]
                    }
                    maxBarSize={42}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Modality Breakdown */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
            Modalidades
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Distribuição em {periodWindow.shortLabel}
          </p>

          <div className="space-y-4">
            {chartModalities.map((m) => {
              const barWidth = Math.round((m.count / maxModalityCount) * 100);
              return (
                <div key={m.name}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {m.name}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 font-medium">
                      {m.count} {m.count === 1 ? 'treino' : 'treinos'}
                      {m.km > 0 ? ` • ${formatKm(m.km)} km` : ''}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${m.count > 0 ? Math.max(6, barWidth) : 0}%`,
                        backgroundColor: m.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile Export Bar */}
      <div className="sm:hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
          Exportar Relatório ({periodWindow.shortLabel})
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => exportPeriodPDF(buildExportPayload())}
            className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 active:scale-[0.98] cursor-pointer"
          >
            <FileText className="w-4 h-4 text-red-500" />
            Exportar PDF
          </button>
          <button
            type="button"
            onClick={() => exportPeriodExcel(buildExportPayload())}
            className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 active:scale-[0.98] cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
            Exportar Excel
          </button>
        </div>
      </div>
    </div>
  );
}
