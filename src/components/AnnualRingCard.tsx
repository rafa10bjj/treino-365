import { Flame, Trophy } from 'lucide-react';
import { getDaysInYear } from '../utils/dates';

interface AnnualRingCardProps {
  year: number;
  uniqueDays: number;
  totalSessions: number;
  currentStreak: number;
  bestStreak: number;
  filterLabel?: string | null;
  accentColor?: string;
  onClearFilter?: () => void;
}

export function AnnualRingCard({
  year,
  uniqueDays,
  totalSessions,
  currentStreak,
  bestStreak,
  filterLabel,
  accentColor = '#10B981',
  onClearFilter,
}: AnnualRingCardProps) {
  const daysInYear = getDaysInYear(year);
  const progress = Math.min(1, uniqueDays / daysInYear);
  const pct = ((uniqueDays / daysInYear) * 100).toFixed(1).replace('.', ',');

  const size = 188;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 sm:p-6 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Progresso do Ano
          </p>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
            {filterLabel ? `Meta ${year} • ${filterLabel}` : `Contador Geral ${year}`}
          </h2>
        </div>
        {filterLabel && onClearFilter && (
          <button
            type="button"
            onClick={onClearFilter}
            className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Ver todas
          </button>
        )}
      </div>

      <div className="flex flex-col items-center">
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              strokeWidth={strokeWidth}
              className="stroke-slate-100 dark:stroke-slate-800"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={accentColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-700 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {uniqueDays}
              </span>
              <span className="text-lg font-semibold text-slate-400 dark:text-slate-500">
                / {daysInYear}
              </span>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              dias treinados em {year}
            </span>
            <span
              className="mt-1.5 text-xs font-bold px-2 py-0.5 rounded-full"
              style={{
                backgroundColor: `${accentColor}1A`,
                color: accentColor,
              }}
            >
              {pct}% do ano
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 w-full mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="text-center rounded-xl bg-slate-50 dark:bg-slate-800/60 py-2.5 px-2">
            <p className="text-lg font-bold text-slate-900 dark:text-white">{totalSessions}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Treinos</p>
          </div>
          <div className="text-center rounded-xl bg-slate-50 dark:bg-slate-800/60 py-2.5 px-2">
            <p className="text-lg font-bold text-amber-500 flex items-center justify-center gap-1">
              <Flame className="w-4 h-4" />
              {currentStreak}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Sequência</p>
          </div>
          <div className="text-center rounded-xl bg-slate-50 dark:bg-slate-800/60 py-2.5 px-2">
            <p className="text-lg font-bold text-indigo-500 flex items-center justify-center gap-1">
              <Trophy className="w-4 h-4" />
              {bestStreak}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Recorde</p>
          </div>
        </div>
      </div>
    </div>
  );
}
