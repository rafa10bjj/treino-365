import { useMemo, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import type { Workout } from '../types';
import { buildAnnualHeatmap, countUniqueDays, formatDateBR, formatKm, type HeatmapCell } from '../utils/dates';

interface AnnualHeatmapProps {
  year: number;
  workouts: Workout[];
}

export function AnnualHeatmap({ year, workouts }: AnnualHeatmapProps) {
  const { weeks, monthLabels } = useMemo(
    () => buildAnnualHeatmap(year, workouts),
    [year, workouts],
  );
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);
  const activeDays = useMemo(() => countUniqueDays(workouts), [workouts]);

  const getCellClass = (cell: HeatmapCell): string => {
    if (!cell.date) return 'bg-transparent';
    if (cell.count === 0) return 'bg-slate-100 dark:bg-slate-800/80';
    if (cell.count === 1) return 'bg-emerald-300 dark:bg-emerald-700';
    if (cell.count === 2) return 'bg-emerald-500 dark:bg-emerald-500';
    return 'bg-emerald-600 dark:bg-emerald-400';
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-emerald-500" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Frequência {year}
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            • {activeDays} {activeDays === 1 ? 'dia ativo' : 'dias ativos'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <span>Menos</span>
          <span className="w-2.5 h-2.5 rounded-[3px] bg-slate-100 dark:bg-slate-800" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-emerald-300 dark:bg-emerald-700" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-emerald-500" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-emerald-600 dark:bg-emerald-400" />
          <span>Mais</span>
        </div>
      </div>

      <div className="overflow-x-auto no-scrollbar pb-1">
        <div className="inline-block min-w-full">
          {/* Month labels row */}
          <div className="relative h-4 mb-1.5 text-[10px] font-medium text-slate-400 dark:text-slate-500">
            {monthLabels.map((m) => (
              <span
                key={`${m.label}-${m.weekIndex}`}
                className="absolute top-0"
                style={{ left: `${m.weekIndex * 14}px` }}
              >
                {m.label}
              </span>
            ))}
          </div>

          {/* 53-week x 7-day grid */}
          <div className="flex gap-[3px]">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-[3px]">
                {week.map((cell, dIdx) => (
                  <button
                    key={`${wIdx}-${dIdx}`}
                    type="button"
                    disabled={!cell.date}
                    onClick={() => cell.date && setSelectedCell(cell)}
                    onMouseEnter={() => cell.date && setSelectedCell(cell)}
                    title={
                      cell.date
                        ? `${formatDateBR(cell.date)}: ${cell.count} ${cell.count === 1 ? 'treino' : 'treinos'}`
                        : undefined
                    }
                    className={`w-[11px] h-[11px] rounded-[2.5px] transition-transform ${
                      cell.date ? 'cursor-pointer hover:scale-125' : 'pointer-events-none'
                    } ${getCellClass(cell)} ${
                      selectedCell?.date === cell.date && cell.date
                        ? 'ring-2 ring-slate-900 dark:ring-white'
                        : ''
                    }`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive day detail bar */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 min-h-[28px] flex flex-wrap items-center justify-between gap-2 text-xs">
        {selectedCell?.date ? (
          <>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {formatDateBR(selectedCell.date)}
            </span>
            {selectedCell.count === 0 ? (
              <span className="text-slate-400 dark:text-slate-500">Nenhum treino registrado</span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {selectedCell.workouts.map((w) => (
                  <span
                    key={w.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium"
                    style={{
                      backgroundColor: `${w.modalityColor}1F`,
                      color: w.modalityColor,
                    }}
                  >
                    {w.modalityName}
                    {w.distanceKm && w.distanceKm > 0 ? ` • ${formatKm(w.distanceKm)} km` : ''}
                  </span>
                ))}
              </div>
            )}
          </>
        ) : (
          <span className="text-slate-400 dark:text-slate-500">
            Toque ou passe o mouse em um dia para ver os detalhes.
          </span>
        )}
      </div>
    </div>
  );
}
