export type ModalityIconKey =
  | 'martial'
  | 'dumbbell'
  | 'run'
  | 'bike'
  | 'swim'
  | 'flame'
  | 'heart'
  | 'trophy';

export interface Modality {
  id: string;
  name: string;
  color: string;
  icon: ModalityIconKey;
  tracksDistance: boolean;
  isDefault?: boolean;
  ownerId?: string;
  createdAt?: string;
}

export interface Workout {
  id: string;
  ownerId: string;
  modalityId: string;
  modalityName: string;
  modalityColor: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  year: number;
  month: number; // 1-12
  distanceKm?: number;
  description?: string;
  photoDataUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type PeriodType = 'mensal' | 'trimestral' | 'semestral' | 'anual';

export type TabId = 'inicio' | 'historico' | 'dashboard' | 'modalidades';

export const DEFAULT_MODALITIES: Modality[] = [
  {
    id: 'jiu-jitsu',
    name: 'Jiu-Jitsu',
    color: '#6366F1',
    icon: 'martial',
    tracksDistance: false,
    isDefault: true,
  },
  {
    id: 'musculacao',
    name: 'Musculação',
    color: '#10B981',
    icon: 'dumbbell',
    tracksDistance: false,
    isDefault: true,
  },
  {
    id: 'corrida',
    name: 'Corrida',
    color: '#F59E0B',
    icon: 'run',
    tracksDistance: true,
    isDefault: true,
  },
];

export const COLOR_PRESETS = [
  '#6366F1', // Indigo
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#EF4444', // Red
  '#0EA5E9', // Sky
  '#EC4899', // Pink
  '#8B5CF6', // Violet
  '#14B8A6', // Teal
];

export const ICON_OPTIONS: { key: ModalityIconKey; label: string }[] = [
  { key: 'martial', label: 'Luta / Kimono' },
  { key: 'dumbbell', label: 'Musculação' },
  { key: 'run', label: 'Corrida' },
  { key: 'bike', label: 'Ciclismo' },
  { key: 'swim', label: 'Natação' },
  { key: 'flame', label: 'Funcional' },
  { key: 'heart', label: 'Cardio' },
  { key: 'trophy', label: 'Esporte' },
];
