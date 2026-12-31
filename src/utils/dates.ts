import type { PeriodType, Workout } from '../types';

export const MONTH_NAMES_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const MONTH_NAMES_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getTodayLocalDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentLocalTime(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${min}`;
}

export function formatDateBR(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatKm(km: number): string {
  return km.toLocaleString('pt-BR', {
    minimumFractionDigits: km % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  });
}

export function getDefaultSelectedYear(): number {
  const now = new Date();
  const y = now.getFullYear();
  // On Dec 31, 2026 users planning for 2027 see 2027 by default, while 2026 stays selectable.
  return y < 2027 ? 2027 : y;
}

export function countUniqueDays(workouts: Workout[]): number {
  return new Set(workouts.map((w) => w.date)).size;
}

export function calculateStreak(workouts: Workout[]): { current: number; best: number } {
  const uniqueDates = Array.from(new Set(workouts.map((w) => w.date))).sort();
  if (uniqueDates.length === 0) return { current: 0, best: 0 };

  let best = 1;
  let running = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const prev = new Date(`${uniqueDates[i - 1]}T00:00:00`);
    const curr = new Date(`${uniqueDates[i]}T00:00:00`);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
    if (diffDays === 1) {
      running += 1;
      if (running > best) best = running;
    } else if (diffDays > 1) {
      running = 1;
    }
  }

  // Current streak counts backwards from today or yesterday
  const today = getTodayLocalDate();
  const dateSet = new Set(uniqueDates);
  const anchor = new Date(`${today}T00:00:00`);
  if (!dateSet.has(today)) {
    anchor.setDate(anchor.getDate() - 1);
  }

  let current = 0;
  while (true) {
    const y = anchor.getFullYear();
    const m = String(anchor.getMonth() + 1).padStart(2, '0');
    const d = String(anchor.getDate()).padStart(2, '0');
    const key = `${y}-${m}-${d}`;
    if (dateSet.has(key)) {
      current += 1;
      anchor.setDate(anchor.getDate() - 1);
    } else {
      break;
    }
  }

  return { current, best };
}

export interface PeriodWindow {
  label: string;
  shortLabel: string;
  months: number[]; // 1..12
  totalDays: number;
}

export function getPeriodWindow(
  period: PeriodType,
  year: number,
  monthIndex: number, // 1..12
  quarterIndex: number, // 1..4
  semesterIndex: number, // 1..2
): PeriodWindow {
  if (period === 'mensal') {
    const totalDays = getDaysInMonth(year, monthIndex);
    return {
      label: `${MONTH_NAMES_FULL[monthIndex - 1]} ${year}`,
      shortLabel: `${MONTH_NAMES_SHORT[monthIndex - 1]}/${year}`,
      months: [monthIndex],
      totalDays,
    };
  }
  if (period === 'trimestral') {
    const start = (quarterIndex - 1) * 3 + 1;
    const months = [start, start + 1, start + 2];
    const totalDays = months.reduce((acc, m) => acc + getDaysInMonth(year, m), 0);
    return {
      label: `${quarterIndex}º Trimestre ${year} (${MONTH_NAMES_SHORT[start - 1]}–${MONTH_NAMES_SHORT[start + 1]})`,
      shortLabel: `T${quarterIndex}/${year}`,
      months,
      totalDays,
    };
  }
  if (period === 'semestral') {
    const months = semesterIndex === 1 ? [1, 2, 3, 4, 5, 6] : [7, 8, 9, 10, 11, 12];
    const totalDays = months.reduce((acc, m) => acc + getDaysInMonth(year, m), 0);
    return {
      label: `${semesterIndex}º Semestre ${year} (${semesterIndex === 1 ? 'Jan–Jun' : 'Jul–Dez'})`,
      shortLabel: `S${semesterIndex}/${year}`,
      months,
      totalDays,
    };
  }
  return {
    label: `Ano ${year}`,
    shortLabel: `${year}`,
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    totalDays: getDaysInYear(year),
  };
}

export interface HeatmapCell {
  date: string | null; // null for padding cells
  count: number;
  workouts: Workout[];
  month: number;
}

export function buildAnnualHeatmap(year: number, workouts: Workout[]): {
  weeks: HeatmapCell[][];
  monthLabels: { label: string; weekIndex: number }[];
} {
  const byDate = new Map<string, Workout[]>();
  for (const w of workouts) {
    if (w.year !== year) continue;
    const list = byDate.get(w.date) || [];
    list.push(w);
    byDate.set(w.date, list);
  }

  const jan1 = new Date(year, 0, 1);
  const startDayOfWeek = jan1.getDay(); // 0=Sun..6=Sat
  const totalDays = getDaysInYear(year);

  const cells: HeatmapCell[] = [];
  for (let i = 0; i < startDayOfWeek; i++) {
    cells.push({ date: null, count: 0, workouts: [], month: 0 });
  }

  for (let dayOffset = 0; dayOffset < totalDays; dayOffset++) {
    const d = new Date(year, 0, 1 + dayOffset);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const day = d.getDate();
    const key = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const list = byDate.get(key) || [];
    cells.push({ date: key, count: list.length, workouts: list, month: m });
  }

  while (cells.length % 7 !== 0) {
    cells.push({ date: null, count: 0, workouts: [], month: 0 });
  }

  const weeks: HeatmapCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  const monthLabels: { label: string; weekIndex: number }[] = [];
  let lastMonth = 0;
  weeks.forEach((week, wIdx) => {
    const firstReal = week.find((c) => c.date !== null && c.date.endsWith('-01'));
    const candidate = firstReal || (wIdx === 0 ? week.find((c) => c.date !== null) : undefined);
    if (candidate && candidate.month !== lastMonth) {
      monthLabels.push({ label: MONTH_NAMES_SHORT[candidate.month - 1], weekIndex: wIdx });
      lastMonth = candidate.month;
    }
  });

  return { weeks, monthLabels };
}
