import { useState } from 'react';
import { Plus, Route, Trash2, Loader2 } from 'lucide-react';
import {
  COLOR_PRESETS,
  ICON_OPTIONS,
  type Modality,
  type ModalityIconKey,
} from '../types';
import { ModalityIcon } from './ModalityIcon';

interface ModalitiesViewProps {
  modalities: Modality[];
  workoutCountByModality: Map<string, { count: number; km: number }>;
  onCreateModality: (data: {
    name: string;
    color: string;
    icon: ModalityIconKey;
    tracksDistance: boolean;
  }) => Promise<void>;
  onDeleteModality: (modality: Modality) => Promise<void>;
}

export function ModalitiesView({
  modalities,
  workoutCountByModality,
  onCreateModality,
  onDeleteModality,
}: ModalitiesViewProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLOR_PRESETS[3]);
  const [icon, setIcon] = useState<ModalityIconKey>('flame');
  const [tracksDistance, setTracksDistance] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('Digite o nome da modalidade.');
      return;
    }
    if (trimmed.length > 40) {
      setErrorMsg('O nome pode ter no máximo 40 caracteres.');
      return;
    }
    if (modalities.some((m) => m.name.toLowerCase() === trimmed.toLowerCase())) {
      setErrorMsg('Essa modalidade já existe.');
      return;
    }
    setSaving(true);
    try {
      await onCreateModality({ name: trimmed, color, icon, tracksDistance });
      setName('');
      setTracksDistance(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao criar modalidade.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Create Custom Modality Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-xs space-y-4 h-fit"
      >
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Nova Modalidade
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Adicione outros esportes como Natação, Ciclismo, Muay Thai ou CrossFit.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300"
          >
            {errorMsg}
          </div>
        )}

        <div>
          <label
            htmlFor="modality-name"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
          >
            Nome da modalidade
          </label>
          <input
            id="modality-name"
            type="text"
            maxLength={40}
            placeholder="Ex.: Ciclismo, Natação, Boxe..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
            Cor
          </label>
          <div className="flex flex-wrap gap-2">
            {COLOR_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Cor ${c}`}
                className={`w-8 h-8 rounded-full transition-transform cursor-pointer ${
                  color === c ? 'scale-110 ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900' : ''
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
            Ícone
          </label>
          <div className="grid grid-cols-4 gap-2">
            {ICON_OPTIONS.map((opt) => {
              const active = icon === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setIcon(opt.key)}
                  className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl border text-[11px] font-medium transition-all cursor-pointer ${
                    active
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <ModalityIcon icon={opt.key} className="w-4 h-4" />
                  <span className="truncate max-w-full">{opt.label.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 cursor-pointer">
          <div className="flex items-center gap-2.5">
            <Route className="w-4 h-4 text-amber-500 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Somar distância em km
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Ideal para corrida, ciclismo ou caminhada
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={tracksDistance}
            onChange={(e) => setTracksDistance(e.target.checked)}
            className="w-4 h-4 accent-emerald-500 cursor-pointer"
          />
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-60"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Adicionando...
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" />
              Adicionar Modalidade
            </>
          )}
        </button>
      </form>

      {/* Existing Modalities List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-xs">
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
          Suas Modalidades
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Padrões prontos + modalidades personalizadas da sua conta.
        </p>

        <div className="space-y-2.5">
          {modalities.map((m) => {
            const stats = workoutCountByModality.get(m.id) || { count: 0, km: 0 };
            return (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${m.color}20`, color: m.color }}
                  >
                    <ModalityIcon icon={m.icon} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {m.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {stats.count} {stats.count === 1 ? 'treino no ano' : 'treinos no ano'}
                      {m.tracksDistance ? ' • Soma km' : ''}
                    </p>
                  </div>
                </div>

                {m.isDefault ? (
                  <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                    Padrão
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onDeleteModality(m)}
                    aria-label={`Remover ${m.name}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
