import { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BarChart3,
  ExternalLink,
  Flame,
  History,
  Home,
  Layers,
  LogIn,
  LogOut,
  Moon,
  Plus,
  Route,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  DEFAULT_MODALITIES,
  type Modality,
  type ModalityIconKey,
  type TabId,
  type Workout,
} from './types';
import {
  calculateStreak,
  countUniqueDays,
  formatDateBR,
  formatKm,
  getDefaultSelectedYear,
} from './utils/dates';
import { AnnualRingCard } from './components/AnnualRingCard';
import { AnnualHeatmap } from './components/AnnualHeatmap';
import { WorkoutModal, type WorkoutFormValues } from './components/WorkoutModal';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { ModalitiesView } from './components/ModalitiesView';
import { ModalityIcon } from './components/ModalityIcon';

const NAV_ITEMS: { id: TabId; label: string; shortLabel: string; icon: typeof Home }[] = [
  { id: 'inicio', label: 'Início', shortLabel: 'Início', icon: Home },
  { id: 'historico', label: 'Histórico & Fotos', shortLabel: 'Histórico', icon: History },
  { id: 'dashboard', label: 'Dashboard & Relatórios', shortLabel: 'Dashboard', icon: BarChart3 },
  { id: 'modalidades', label: 'Modalidades', shortLabel: 'Modalidades', icon: Layers },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authBannerError, setAuthBannerError] = useState<string | null>(null);
  const [showOpenInBrowser, setShowOpenInBrowser] = useState(false);

  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [customModalities, setCustomModalities] = useState<Modality[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabId>('inicio');
  const [selectedYear, setSelectedYear] = useState<number>(getDefaultSelectedYear());
  const [homeModalityFilter, setHomeModalityFilter] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState<Workout | null>(null);
  const [savingWorkout, setSavingWorkout] = useState(false);

  const [lightbox, setLightbox] = useState<{ url: string; caption: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      setToast('Conexão restabelecida — sincronizando treinos!');
      window.setTimeout(() => setToast(null), 3200);
    };
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Light / Dark theme preference (UI-only preference)
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('treino365_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // ignore storage restrictions
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem('treino365_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  // Normalize 127.0.0.1 -> localhost on load for Firebase Auth compatibility
  useEffect(() => {
    const standaloneUrl = new URL(window.location.href);
    if (standaloneUrl.hostname === '127.0.0.1') {
      standaloneUrl.hostname = 'localhost';
      window.location.replace(standaloneUrl.toString());
    }
  }, []);

  // Auth + scoped Firestore listeners (never fire reads when signed out)
  useEffect(() => {
    let unsubWorkouts: (() => void) | null = null;
    let unsubModalities: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      unsubWorkouts?.();
      unsubModalities?.();
      unsubWorkouts = null;
      unsubModalities = null;

      setUser(currentUser);
      setAuthReady(true);
      setDataError(null);

      if (!currentUser) {
        setWorkouts([]);
        setCustomModalities([]);
        return;
      }

      const workoutsQuery = query(
        collection(db, 'workouts'),
        where('ownerId', '==', currentUser.uid),
      );
      unsubWorkouts = onSnapshot(
        workoutsQuery,
        (snapshot) => {
          const items: Workout[] = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Workout, 'id'>),
          }));
          setWorkouts(items);
        },
        (err) => {
          setDataError('Não foi possível sincronizar seus treinos. Verifique sua conexão.');
          try {
            handleFirestoreError(err, OperationType.LIST, 'workouts');
          } catch {
            // logged by handleFirestoreError
          }
        },
      );

      const modalitiesQuery = query(
        collection(db, 'modalities'),
        where('ownerId', '==', currentUser.uid),
      );
      unsubModalities = onSnapshot(
        modalitiesQuery,
        (snapshot) => {
          const items: Modality[] = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Modality, 'id'>),
            isDefault: false,
          }));
          items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
          setCustomModalities(items);
        },
        (err) => {
          setDataError('Não foi possível carregar suas modalidades personalizadas.');
          try {
            handleFirestoreError(err, OperationType.LIST, 'modalities');
          } catch {
            // logged by handleFirestoreError
          }
        },
      );
    });

    return () => {
      unsubAuth();
      unsubWorkouts?.();
      unsubModalities?.();
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const triggerGoogleSignIn = async (): Promise<User | null> => {
    const standaloneUrl = new URL(window.location.href);
    if (standaloneUrl.hostname === '127.0.0.1') {
      standaloneUrl.hostname = 'localhost';
      window.location.replace(standaloneUrl.toString());
      return null;
    }

    setAuthBannerError(null);
    setShowOpenInBrowser(false);
    setAuthLoading(true);

    try {
      const result = await signInWithPopup(auth, googleProvider);
      showToast(`Bem-vindo, ${result.user.displayName?.split(' ')[0] || 'atleta'}!`);
      return result.user;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        window.self !== window.top ||
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setShowOpenInBrowser(true);
        setAuthBannerError(
          'O popup de login com Google foi bloqueado ou fechado. Tente novamente ou abra o app direto no navegador.',
        );
      } else {
        setAuthBannerError('Não foi possível entrar com sua conta Google. Tente novamente.');
      }
      return null;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Você saiu da sua conta.');
  };

  const allModalities = useMemo<Modality[]>(
    () => [...DEFAULT_MODALITIES, ...customModalities],
    [customModalities],
  );

  const availableYears = useMemo(() => {
    const set = new Set<number>([2026, 2027, 2028, selectedYear]);
    for (const w of workouts) set.add(w.year);
    return Array.from(set).sort((a, b) => b - a);
  }, [workouts, selectedYear]);

  const yearWorkouts = useMemo(
    () => workouts.filter((w) => w.year === selectedYear),
    [workouts, selectedYear],
  );

  const homeFilteredWorkouts = useMemo(() => {
    if (!homeModalityFilter) return yearWorkouts;
    return yearWorkouts.filter((w) => w.modalityId === homeModalityFilter);
  }, [yearWorkouts, homeModalityFilter]);

  const activeHomeModality = useMemo(
    () => allModalities.find((m) => m.id === homeModalityFilter) || null,
    [allModalities, homeModalityFilter],
  );

  const homeUniqueDays = useMemo(
    () => countUniqueDays(homeFilteredWorkouts),
    [homeFilteredWorkouts],
  );
  const homeStreaks = useMemo(
    () => calculateStreak(homeFilteredWorkouts),
    [homeFilteredWorkouts],
  );

  const workoutCountByModality = useMemo(() => {
    const map = new Map<string, { count: number; km: number }>();
    for (const w of yearWorkouts) {
      const curr = map.get(w.modalityId) || { count: 0, km: 0 };
      curr.count += 1;
      curr.km += w.distanceKm || 0;
      map.set(w.modalityId, curr);
    }
    return map;
  }, [yearWorkouts]);

  const recentWorkouts = useMemo(
    () =>
      [...homeFilteredWorkouts]
        .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
        .slice(0, 5),
    [homeFilteredWorkouts],
  );

  const handleSaveWorkout = async (values: WorkoutFormValues, editingId?: string) => {
    setSavingWorkout(true);
    try {
      let currentUser = auth.currentUser;
      if (!currentUser) {
        currentUser = await triggerGoogleSignIn();
        if (!currentUser) return;
      }

      const [yearStr, monthStr] = values.date.split('-');
      const yearNum = Number(yearStr);
      const monthNum = Number(monthStr);
      const nowIso = new Date().toISOString();

      const payload: Record<string, unknown> = {
        ownerId: currentUser.uid,
        modalityId: values.modalityId,
        modalityName: values.modalityName,
        modalityColor: values.modalityColor,
        date: values.date,
        time: values.time,
        year: yearNum,
        month: monthNum,
        updatedAt: nowIso,
      };

      if (typeof values.distanceKm === 'number' && values.distanceKm > 0) {
        payload.distanceKm = values.distanceKm;
      }
      if (values.description) {
        payload.description = values.description;
      }
      if (values.photoDataUrl) {
        payload.photoDataUrl = values.photoDataUrl;
      }

      if (editingId) {
        const ref = doc(db, 'workouts', editingId);
        try {
          await updateDoc(ref, {
            ...payload,
            distanceKm: typeof values.distanceKm === 'number' && values.distanceKm > 0 ? values.distanceKm : 0,
            description: values.description || '',
            photoDataUrl: values.photoDataUrl || '',
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `workouts/${editingId}`);
        }
        showToast('Treino atualizado com sucesso!');
      } else {
        payload.createdAt = nowIso;
        try {
          await addDoc(collection(db, 'workouts'), payload);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'workouts');
        }
        setSelectedYear(yearNum);
        showToast('Treino salvo! +1 na sua contagem anual.');
      }

      setModalOpen(false);
      setEditingWorkout(null);
    } finally {
      setSavingWorkout(false);
    }
  };

  const handleDeleteWorkout = async (workout: Workout) => {
    if (!auth.currentUser) return;
    try {
      await deleteDoc(doc(db, 'workouts', workout.id));
      showToast('Treino excluído.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `workouts/${workout.id}`);
    }
  };

  const handleCreateModality = async (data: {
    name: string;
    color: string;
    icon: ModalityIconKey;
    tracksDistance: boolean;
  }) => {
    let currentUser = auth.currentUser;
    if (!currentUser) {
      currentUser = await triggerGoogleSignIn();
      if (!currentUser) return;
    }

    const payload = {
      ownerId: currentUser.uid,
      name: data.name,
      color: data.color,
      icon: data.icon,
      tracksDistance: data.tracksDistance,
      createdAt: new Date().toISOString(),
    };

    try {
      await addDoc(collection(db, 'modalities'), payload);
      showToast(`Modalidade "${data.name}" adicionada!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'modalities');
    }
  };

  const handleDeleteModality = async (modality: Modality) => {
    if (!auth.currentUser || modality.isDefault) return;
    try {
      await deleteDoc(doc(db, 'modalities', modality.id));
      if (homeModalityFilter === modality.id) setHomeModalityFilter(null);
      showToast(`Modalidade "${modality.name}" removida.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `modalities/${modality.id}`);
    }
  };

  const standaloneUrl = typeof window !== 'undefined' ? window.location.href : '/';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-slate-900/95 px-4 py-5 z-30">
        <div className="flex items-center gap-2.5 px-2 mb-6">
          <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
              Treino 365
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Contador anual
            </p>
          </div>
        </div>

        {/* User Profile / Sign-In Card */}
        <div className="mb-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
          {user ? (
            <div className="flex items-center gap-2.5">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Avatar'}
                  className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-sm">
                  {(user.displayName || user.email || 'A')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {user.displayName || 'Atleta'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sair"
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={authLoading || !authReady}
              onClick={triggerGoogleSignIn}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-emerald-500 transition-colors cursor-pointer shadow-xs"
            >
              <LogIn className="w-4 h-4 text-emerald-500" />
              {authLoading ? 'Conectando...' : 'Entrar com Google'}
            </button>
          )}
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={() => {
            setEditingWorkout(null);
            setModalOpen(true);
          }}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm shadow-md shadow-emerald-500/20 transition-all mb-6 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo Treino
        </button>

        {/* Nav links */}
        <nav className="space-y-1 flex-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Theme Switcher */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {isDark ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
              {isDark ? 'Tema Escuro' : 'Tema Claro'}
            </span>
            <span className="text-[11px] text-slate-400">Alternar</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            {/* Mobile Brand / Desktop Page Title */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="lg:hidden w-8 h-8 rounded-xl bg-emerald-500 flex items-center justify-center text-white shrink-0">
                <Flame className="w-4 h-4" />
              </div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                <span className="lg:hidden">Treino 365</span>
                <span className="hidden lg:inline">
                  {NAV_ITEMS.find((i) => i.id === activeTab)?.label} — {selectedYear}
                </span>
              </h1>
            </div>

            {/* Right controls: Year selector, Theme (mobile), User (mobile) */}
            <div className="flex items-center gap-2">
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                aria-label="Selecionar ano"
                className="px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setIsDark((d) => !d)}
                aria-label="Alternar tema claro e escuro"
                className="lg:hidden p-2 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
              </button>

              <div className="lg:hidden">
                {user ? (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    title={`Sair (${user.email})`}
                    className="flex items-center gap-1.5 p-0.5 rounded-full border-2 border-emerald-500 cursor-pointer"
                  >
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Perfil'}
                        className="w-7 h-7 rounded-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-emerald-500 text-white text-xs font-bold flex items-center justify-center">
                        {(user.displayName || user.email || 'A')[0].toUpperCase()}
                      </div>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={authLoading || !authReady}
                    onClick={triggerGoogleSignIn}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-500 text-white hover:bg-emerald-600 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Entrar
                  </button>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 lg:pb-10 space-y-5">
          {/* Offline Mode Banner */}
          {isOffline && (
            <div
              role="status"
              className="rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300"
            >
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>
                Modo offline ativo — você pode registrar treinos normalmente e tudo sincroniza sozinho quando a internet voltar.
              </span>
            </div>
          )}

          {/* Auth Welcome Banner when signed out */}
          {authReady && !user && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/8 dark:bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Entre com sua Conta Google para salvar sua contagem de {selectedYear}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Seus treinos, fotos, km corridos e relatórios ficam sincronizados entre celular e computador.
                </p>
              </div>
              <button
                type="button"
                disabled={authLoading}
                onClick={triggerGoogleSignIn}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-sm shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                {authLoading ? 'Conectando...' : 'Entrar com Google'}
              </button>
            </div>
          )}

          {/* Auth / Data Error Alert */}
          {(authBannerError || dataError) && (
            <div
              role="alert"
              className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200"
            >
              <span>{authBannerError || dataError}</span>
              {showOpenInBrowser && (
                <a
                  href={standaloneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold shrink-0 w-fit"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Abrir no navegador para entrar
                </a>
              )}
            </div>
          )}

          {/* TAB 1: INÍCIO */}
          {activeTab === 'inicio' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Annual Counter Ring */}
                <div className="lg:col-span-5">
                  <AnnualRingCard
                    year={selectedYear}
                    uniqueDays={homeUniqueDays}
                    totalSessions={homeFilteredWorkouts.length}
                    currentStreak={homeStreaks.current}
                    bestStreak={homeStreaks.best}
                    filterLabel={activeHomeModality?.name || null}
                    accentColor={activeHomeModality?.color || '#10B981'}
                    onClearFilter={() => setHomeModalityFilter(null)}
                  />
                </div>

                {/* Modality Cards + Quick Recent */}
                <div className="lg:col-span-7 flex flex-col gap-5">
                  {/* Modality Cards */}
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                        Modalidades em {selectedYear}
                      </h2>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Toque para filtrar o contador
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {allModalities.map((mod) => {
                        const stats = workoutCountByModality.get(mod.id) || {
                          count: 0,
                          km: 0,
                        };
                        const isSelected = homeModalityFilter === mod.id;
                        return (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() =>
                              setHomeModalityFilter((prev) =>
                                prev === mod.id ? null : mod.id,
                              )
                            }
                            className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-white dark:bg-slate-900 shadow-md scale-[1.01]'
                                : 'bg-white dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-xs'
                            }`}
                            style={
                              isSelected
                                ? {
                                    borderColor: mod.color,
                                    boxShadow: `0 0 0 1px ${mod.color}`,
                                  }
                                : undefined
                            }
                          >
                            <div
                              className="w-9 h-9 rounded-xl flex items-center justify-center mb-3"
                              style={{
                                backgroundColor: `${mod.color}1F`,
                                color: mod.color,
                              }}
                            >
                              <ModalityIcon icon={mod.icon} className="w-4 h-4" />
                            </div>
                            <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {mod.name}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold text-white"
                                style={{ backgroundColor: mod.color }}
                              >
                                {stats.count} {stats.count === 1 ? 'treino' : 'treinos'}
                              </span>
                              {mod.tracksDistance && (
                                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                  <Route className="w-3 h-3" />
                                  {formatKm(stats.km)} km
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Recent Workouts Compact Feed */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-xs flex-1">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Últimos Treinos
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('historico')}
                        className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Ver tudo
                      </button>
                    </div>

                    {recentWorkouts.length === 0 ? (
                      <div className="py-6 text-center">
                        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          Nenhum treino registrado em {selectedYear} ainda.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingWorkout(null);
                            setModalOpen(true);
                          }}
                          className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Registrar 1º treino de {selectedYear}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {recentWorkouts.map((w) => (
                          <div
                            key={w.id}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800"
                          >
                            {w.photoDataUrl ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightbox({
                                    url: w.photoDataUrl!,
                                    caption: `${w.modalityName} • ${formatDateBR(w.date)}`,
                                  })
                                }
                                className="w-11 h-11 rounded-lg overflow-hidden shrink-0 cursor-pointer"
                              >
                                <img
                                  src={w.photoDataUrl}
                                  alt={w.modalityName}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ) : (
                              <div
                                className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0 font-bold text-xs"
                                style={{
                                  backgroundColor: `${w.modalityColor}1F`,
                                  color: w.modalityColor,
                                }}
                              >
                                {w.modalityName.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {w.modalityName}
                                </span>
                                {w.distanceKm && w.distanceKm > 0 && (
                                  <span className="text-[11px] font-semibold text-amber-500">
                                    • {formatKm(w.distanceKm)} km
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {formatDateBR(w.date)} às {w.time}
                                {w.description ? ` — ${w.description}` : ''}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Annual 365-Day Heatmap */}
              <AnnualHeatmap year={selectedYear} workouts={homeFilteredWorkouts} />
            </div>
          )}

          {/* TAB 2: HISTÓRICO & FOTOS */}
          {activeTab === 'historico' && (
            <HistoryView
              year={selectedYear}
              workouts={workouts}
              modalities={allModalities}
              onEdit={(w) => {
                setEditingWorkout(w);
                setModalOpen(true);
              }}
              onDelete={handleDeleteWorkout}
              onOpenPhoto={(url, caption) => setLightbox({ url, caption })}
            />
          )}

          {/* TAB 3: DASHBOARD & RELATÓRIOS */}
          {activeTab === 'dashboard' && (
            <DashboardView
              year={selectedYear}
              workouts={workouts}
              modalities={allModalities}
              userName={user?.displayName || user?.email || 'Atleta'}
              isDark={isDark}
            />
          )}

          {/* TAB 4: MODALIDADES */}
          {activeTab === 'modalidades' && (
            <ModalitiesView
              modalities={allModalities}
              workoutCountByModality={workoutCountByModality}
              onCreateModality={handleCreateModality}
              onDeleteModality={handleDeleteModality}
            />
          )}
        </main>
      </div>

      {/* Mobile Floating Action Button */}
      <button
        type="button"
        onClick={() => {
          setEditingWorkout(null);
          setModalOpen(true);
        }}
        className="lg:hidden fixed right-4 bottom-20 z-30 inline-flex items-center gap-2 px-4 py-3.5 rounded-full bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white font-bold text-sm shadow-xl shadow-emerald-500/30 transition-all cursor-pointer"
      >
        <Plus className="w-5 h-5" />
        Registrar Treino
      </button>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação principal"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 safe-bottom"
      >
        <div className="grid grid-cols-4 h-15">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Quick Workout Log / Edit Modal */}
      <WorkoutModal
        open={modalOpen}
        modalities={allModalities}
        editingWorkout={editingWorkout}
        saving={savingWorkout}
        onClose={() => {
          setModalOpen(false);
          setEditingWorkout(null);
        }}
        onSubmit={handleSaveWorkout}
        onRequestNewModality={() => {
          setModalOpen(false);
          setActiveTab('modalidades');
        }}
      />

      {/* Fullscreen Photo Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Fechar foto"
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightbox.url}
            alt={lightbox.caption}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full rounded-2xl shadow-2xl object-contain"
          />
          <p className="text-sm font-medium text-slate-200 mt-3">{lightbox.caption}</p>
        </div>
      )}

      {/* Toast feedback */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
