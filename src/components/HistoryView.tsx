import { useMemo, useState } from 'react';
import { Calendar, Clock, Pencil, Route, Search, Trash2, Image as ImageIcon } from 'lucide-react';
import type { Modality, Workout } from '../types';
import { formatDateBR, formatKm, MONTH_NAMES_FULL } from '../utils/dates';

interface HistoryViewProps {
  year: number;
  workouts: Workout[];
  modalities: Modality[];
  onEdit: (workout: Workout) => void;
  onDelete: (workout: Workout) => Promise<void>;
  onOpenPhoto: (url: string, caption: string) => void;
}

export function HistoryView({
  year,
  workouts,
  modalities,
  onEdit,
  onDelete,
  onOpenPhoto,
}: HistoryViewProps) {
  const [selectedModality, setSelectedModality] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<number>(0); // 0 = all months
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workouts
      .filter((w) => w.year === year)
      .filter((w) => (selectedModality === 'all' ? true : w.modalityId === selectedModality))
      .filter((w) => (selectedMonth === 0 ? true : w.month === selectedMonth))
      .filter((w) => {
        if (!q) return true;
        return (
          w.modalityName.toLowerCase().includes(q) ||
          (w.description || '').toLowerCase().includes(q) ||
          formatDateBR(w.date).includes(q)
        );
      })
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  }, [workouts, year, selectedModality, selectedMonth, search]);

  const handleDeleteClick = async (w: Workout) => {
    setDeletingId(w.id);
    try {
      await onDelete(w);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-3 shadow-xs">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar por descrição, data ou modalidade..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            aria-label="Filtrar por mês"
            className="px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
          >
            <option value={0}>Todos os meses ({year})</option>
            {MONTH_NAMES_FULL.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setSelectedModality('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
              selectedModality === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Todas
          </button>
          {modalities.map((m) => {
            const active = selectedModality === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedModality(m.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
                style={active ? { backgroundColor: m.color } : undefined}
              >
                {m.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results count */}
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
        {filtered.length} {filtered.length === 1 ? 'treino encontrado' : 'treinos encontrados'}
      </p>

      {/* Workout List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/40 p-10 text-center">
          <ImageIcon className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2.5" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Nenhum treino encontrado
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Ajuste os filtros ou registre um novo treino para começar a contagem de {year}.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((w) => (
            <div
              key={w.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 shadow-xs flex items-start gap-3.5"
            >
              {w.photoDataUrl ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenPhoto(
                      w.photoDataUrl!,
                      `${w.modalityName} • ${formatDateBR(w.date)} às ${w.time}`,
                    )
                  }
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <img
                    src={w.photoDataUrl}
                    alt={`Foto do treino de ${w.modalityName}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ) : (
                <div
                  className="w-12 h-12 rounded-xl shrink-0 flex items-center justify-center font-bold text-sm"
                  style={{
                    backgroundColor: `${w.modalityColor}1C`,
                    color: w.modalityColor,
                  }}
                >
                  {w.modalityName.slice(0, 2).toUpperCase()}
                </div>
              )}

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                    style={{
                      backgroundColor: `${w.modalityColor}1F`,
                      color: w.modalityColor,
                    }}
                  >
                    {w.modalityName}
                  </span>
                  {w.distanceKm && w.distanceKm > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      <Route className="w-3 h-3" />
                      {formatKm(w.distanceKm)} km
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatDateBR(w.date)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {w.time}
                  </span>
                </div>

                {w.description && (
                  <p className="text-sm text-slate-700 dark:text-slate-200 mt-2 whitespace-pre-line break-words">
                    {w.description}
                  </p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onEdit(w)}
                  aria-label="Editar treino"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={deletingId === w.id}
                  onClick={() => handleDeleteClick(w)}
                  aria-label="Excluir treino"
                  className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
