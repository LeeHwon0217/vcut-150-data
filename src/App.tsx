import { Suspense, lazy, useCallback, useState } from 'react';
import { BarChart3, Dumbbell, Salad, Settings } from 'lucide-react';
import { AppStoreProvider, useStore } from './store/AppStore';
import { useCardioTimer, useRestTimer, useVacuumTimer, useWorkoutTimer } from './hooks/useTimers';
import { useWakeLock } from './hooks/useWakeLock';
import { WorkoutTab } from './tabs/WorkoutTab';
import { DietTab } from './tabs/DietTab';
import { SettingsTab } from './tabs/SettingsTab';
import { cx } from './components/ui';
import { todayISO } from './utils/date';

const AnalyticsTab = lazy(() => import('./tabs/AnalyticsTab'));

type Tab = 'workout' | 'diet' | 'analytics' | 'settings';

const TABS: { key: Tab; label: string; Icon: typeof Dumbbell }[] = [
  { key: 'workout', label: '오늘 운동', Icon: Dumbbell },
  { key: 'diet', label: '식단·습관', Icon: Salad },
  { key: 'analytics', label: '추이·분석', Icon: BarChart3 },
  { key: 'settings', label: '설정', Icon: Settings },
];

function Shell() {
  const { updateDaily, toasts, toast } = useStore();
  const [tab, setTab] = useState<Tab>('workout');

  // 타이머는 탭 전환에도 유지되도록 최상위에서 관리
  const onWorkoutAutoPause = useCallback(
    () => toast('90분 도달 — 운동 타이머를 자동으로 멈췄습니다', 'info'),
    [toast],
  );
  const workoutTimer = useWorkoutTimer(onWorkoutAutoPause);
  const restTimer = useRestTimer();
  const onVacuumDone = useCallback(() => {
    updateDaily(todayISO(), (d) => void (d.habits.vacuum = true));
    toast('공복 배큠 4세트 완료 — 습관 자동 체크', 'ok');
  }, [updateDaily, toast]);
  const vacuumTimer = useVacuumTimer(onVacuumDone);

  const onCardioDone = useCallback(() => toast('유산소 15분 종료 — 완료 버튼을 눌러 체크하세요', 'ok'), [toast]);
  const cardioTimer = useCardioTimer(onCardioDone);

  useWakeLock(workoutTimer.running || cardioTimer.running || restTimer.active || vacuumTimer.running);

  return (
    <div className="mx-auto min-h-[100dvh] max-w-md bg-zinc-950">
      <main className="px-4 pb-[calc(6rem+env(safe-area-inset-bottom))]">
        {tab === 'workout' && <WorkoutTab workoutTimer={workoutTimer} restTimer={restTimer} cardioTimer={cardioTimer} />}
        {tab === 'diet' && <DietTab vacuumTimer={vacuumTimer} />}
        {tab === 'analytics' && (
          <Suspense fallback={<div className="py-20 text-center text-sm text-zinc-500">불러오는 중…</div>}>
            <AnalyticsTab />
          </Suspense>
        )}
        {tab === 'settings' && <SettingsTab />}
      </main>

      {/* 다른 탭에서도 휴식 타이머 미니 표시 */}
      {tab !== 'workout' && restTimer.active && (
        <button
          type="button"
          onClick={() => setTab('workout')}
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2 rounded-full bg-sky-500 px-4 py-2 font-mono text-sm font-black text-zinc-950 shadow-lg"
        >
          휴식 {restTimer.remainingSec}s
        </button>
      )}

      <div className="pointer-events-none fixed inset-x-0 top-3 z-50 mx-auto flex max-w-md flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cx(
              'pointer-events-auto rounded-xl px-4 py-2 text-sm font-semibold shadow-xl',
              t.tone === 'ok' && 'bg-green-500 text-zinc-950',
              t.tone === 'error' && 'bg-red-500 text-white',
              t.tone === 'info' && 'bg-zinc-800 text-zinc-100',
            )}
          >
            {t.text}
          </div>
        ))}
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-800 bg-zinc-950/95 backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-4 pb-[env(safe-area-inset-bottom)]">
          {TABS.map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cx(
                'flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-semibold',
                tab === key ? 'text-green-400' : 'text-zinc-500',
              )}
            >
              <Icon size={22} />
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <AppStoreProvider>
      <Shell />
    </AppStoreProvider>
  );
}
