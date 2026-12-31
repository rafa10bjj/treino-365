import { useEffect, useRef, useState } from 'react';
import { Camera, Calendar, Clock, Plus, Route, Trash2, X, Loader2 } from 'lucide-react';
import type { Modality, Workout } from '../types';
import { getCurrentLocalTime, getTodayLocalDate } from '../utils/dates';
import { compressWorkoutPhoto } from '../utils/image';
import { ModalityIcon } from './ModalityIcon';

export interface WorkoutFormValues {
  modalityId: string;
  modalityName: string;
  modalityColor: string;
  date: string;
  time: string;
  distanceKm?: number;
  description: string;
  photoDataUrl?: string;
}

interface WorkoutModalProps {
  open: boolean;
  modalities: Modality[];
  editingWorkout: Workout | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (values: WorkoutFormValues, editingId?: string) => Promise<void>;
  onRequestNewModality: () => void;
}

export function WorkoutModal({
  open,
  modalities,
  editingWorkout,
  saving,
  onClose,
  onSubmit,
  onRequestNewModality,
}: WorkoutModalProps) {
  const [modalityId, setModalityId] = useState<string>(modalities[0]?.id || 'jiu-jitsu');
  const [date, setDate] = useState<string>(getTodayLocalDate());
  const [time, setTime] = useState<string>(getCurrentLocalTime());
  const [distanceInput, setDistanceInput] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoSizeKb, setPhotoSizeKb] = useState<number | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (editingWorkout) {
      setModalityId(editingWorkout.modalityId);
      setDate(editingWorkout.date);
      setTime(editingWorkout.time);
      setDistanceInput(
        editingWorkout.distanceKm && editingWorkout.distanceKm > 0
          ? String(editingWorkout.distanceKm).replace('.', ',')
          : '',
      );
      setDescription(editingWorkout.description || '');
      setPhotoDataUrl(editingWorkout.photoDataUrl);
      setPhotoSizeKb(
        editingWorkout.photoDataUrl
          ? Math.max(1, Math.round((editingWorkout.photoDataUrl.length * 3) / 4 / 1024))
          : null,
      );
    } else {
      setModalityId(modalities[0]?.id || 'jiu-jitsu');
      setDate(getTodayLocalDate());
      setTime(getCurrentLocalTime());
      setDistanceInput('');
      setDescription('');
      setPhotoDataUrl(undefined);
      setPhotoSizeKb(null);
    }
  }, [open, editingWorkout, modalities]);

  if (!open) return null;

  const selectedModality =
    modalities.find((m) => m.id === modalityId) || modalities[0];

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setCompressing(true);
    try {
      const compressed = await compressWorkoutPhoto(file);
      setPhotoDataUrl(compressed.dataUrl);
      setPhotoSizeKb(compressed.sizeKb);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao processar foto.');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedModality) {
      setErrorMsg('Escolha uma modalidade.');
      return;
    }

    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) {
      setErrorMsg('Informe uma data válida.');
      return;
    }

    if (!/^[0-9]{2}:[0-9]{2}$/.test(time)) {
      setErrorMsg('Informe um horário válido.');
      return;
    }

    let parsedKm: number | undefined;
    if (selectedModality.tracksDistance && distanceInput.trim() !== '') {
      const normalized = Number(distanceInput.replace(',', '.'));
      if (Number.isNaN(normalized) || normalized < 0 || normalized > 500) {
        setErrorMsg('Distância deve ser um número entre 0 e 500 km.');
        return;
      }
      parsedKm = Number(normalized.toFixed(2));
    }

    if (description.trim().length > 600) {
      setErrorMsg('A descrição pode ter no máximo 600 caracteres.');
      return;
    }

    try {
      await onSubmit(
        {
          modalityId: selectedModality.id,
          modalityName: selectedModality.name,
          modalityColor: selectedModality.color,
          date,
          time,
          distanceKm: parsedKm,
          description: description.trim(),
          photoDataUrl,
        },
        editingWorkout?.id,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível salvar o treino.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workout-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          <h2 id="workout-modal-title" className="text-lg font-bold text-slate-900 dark:text-white">
            {editingWorkout ? 'Editar Treino' : 'Registrar Treino'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded-full text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          {/* Modality pills */}
          <div className="rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 p-4">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2.5">
              Modalidade
            </label>
            <div className="flex flex-wrap gap-2">
              {modalities.map((mod) => {
                const active = mod.id === selectedModality?.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => setModalityId(mod.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                      active
                        ? 'text-white shadow-sm scale-[1.02]'
                        : 'bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                    style={
                      active
                        ? { backgroundColor: mod.color, borderColor: mod.color }
                        : undefined
                    }
                  >
                    <ModalityIcon icon={mod.icon} className="w-3.5 h-3.5" />
                    {mod.name}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={onRequestNewModality}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-semibold border border-dashed border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Nova
              </button>
            </div>
          </div>

          {/* Date & Time */}
          <div className="rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 p-4">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2.5">
              Data e hora
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="relative">
                <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  required
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* Distance km (for Corrida & distance modalities) */}
          {selectedModality?.tracksDistance && (
            <div className="rounded-2xl bg-white dark:bg-slate-800/70 border border-amber-200 dark:border-amber-500/30 p-4">
              <label
                htmlFor="workout-distance"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2"
              >
                Distância (km)
              </label>
              <div className="relative">
                <Route className="w-4 h-4 text-amber-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="workout-distance"
                  type="text"
                  inputMode="decimal"
                  placeholder="Ex.: 5,5"
                  value={distanceInput}
                  onChange={(e) => setDistanceInput(e.target.value)}
                  className="w-full pl-10 pr-12 py-2.5 rounded-xl text-base font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                  km
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Soma automática no total mensal, trimestral, semestral e anual.
              </p>
            </div>
          )}

          {/* Description */}
          <div className="rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 p-4">
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="workout-desc"
                className="text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Descrição (opcional)
              </label>
              <span className="text-[11px] text-slate-400">{description.length}/600</span>
            </div>
            <textarea
              id="workout-desc"
              rows={3}
              maxLength={600}
              placeholder="Como foi o treino? Ex.: Sparring de guarda aberta, treino de pernas, rodagem leve no parque..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>

          {/* Photo upload */}
          <div className="rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 p-4">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2.5">
              Foto do treino (opcional)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="hidden"
            />
            {photoDataUrl ? (
              <div className="flex items-center justify-between gap-3 p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={photoDataUrl}
                    alt="Prévia do treino"
                    className="w-14 h-14 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      Foto anexada
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {photoSizeKb ? `${photoSizeKb} KB • otimizada` : 'Pronta para salvar'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Trocar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoDataUrl(undefined);
                      setPhotoSizeKb(null);
                    }}
                    aria-label="Remover foto"
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={compressing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 transition-colors cursor-pointer"
              >
                {compressing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Otimizando foto...
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" />
                    Tirar foto ou escolher da galeria
                  </>
                )}
              </button>
            )}
          </div>

          {/* Primary Submit CTA */}
          <div className="pt-1 pb-2">
            <button
              type="submit"
              disabled={saving || compressing}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.99] disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Salvando...
                </>
              ) : editingWorkout ? (
                'Salvar Alterações'
              ) : (
                'Salvar Treino (+1 de 365)'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
