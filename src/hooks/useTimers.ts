import { useCallback, useEffect, useRef, useState } from 'react';
import { CARDIO_SEC, REST_VIBRATION, VACUUM_HOLD_SEC, VACUUM_REST_SEC, VACUUM_ROUNDS, WORKOUT_AUTO_PAUSE_SEC } from '../data/presets';
import { toISODate, todayISO } from '../utils/date';
import { vibrate } from './useWakeLock';

/** 250ms 틱 (타임스탬프 기반이라 백그라운드 스로틀링에도 오차 없음) */
function useTick(active: boolean) {
  const [, setN] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setN((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [active]);
}

/* ───────────── 전체 운동 경과 타이머 ───────────── */

const WORKOUT_TIMER_KEY = 'vcut150.timer.workout';

interface WorkoutTimerState {
  startedAt: number | null; // 실행 중이면 시작 시각
  accumulated: number; // 일시정지까지 누적 ms
  date?: string; // 0초에서 시작한 날짜 (다른 날 기록에 섞이지 않도록)
}

const WORKOUT_CAP_MS = WORKOUT_AUTO_PAUSE_SEC * 1000;

function loadWorkoutTimer(): WorkoutTimerState {
  try {
    const s = JSON.parse(localStorage.getItem(WORKOUT_TIMER_KEY) ?? 'null') as WorkoutTimerState | null;
    // 구버전 상태에는 date가 없으므로 실행 중이면 시작 시각으로 보정
    if (s) return { ...s, date: s.date ?? (s.startedAt ? toISODate(new Date(s.startedAt)) : undefined) };
  } catch {
    /* ignore */
  }
  return { startedAt: null, accumulated: 0 };
}

export function useWorkoutTimer(onAutoPause: () => void) {
  const [state, setState] = useState<WorkoutTimerState>(loadWorkoutTimer);
  const autoPauseRef = useRef(onAutoPause);
  autoPauseRef.current = onAutoPause;
  const running = state.startedAt !== null;
  useTick(running);

  useEffect(() => {
    localStorage.setItem(WORKOUT_TIMER_KEY, JSON.stringify(state));
  }, [state]);

  const elapsedMs = Math.min(WORKOUT_CAP_MS, state.accumulated + (state.startedAt ? Date.now() - state.startedAt : 0));
  const elapsedSec = Math.floor(elapsedMs / 1000);
  const capped = elapsedMs >= WORKOUT_CAP_MS;

  // 90분 도달 시 자동 일시정지 (앱이 꺼져 있었어도 다시 열 때 90분으로 고정)
  useEffect(() => {
    if (running && capped) {
      setState((s) => ({ ...s, startedAt: null, accumulated: WORKOUT_CAP_MS }));
      autoPauseRef.current();
    }
  }, [running, capped]);

  const start = useCallback(
    () =>
      setState((s) => {
        if (s.startedAt) return s;
        const today = todayISO();
        // 이전 날짜에 멈춰 둔 값은 이어서 재지 않고 0부터
        const accumulated = s.date === today ? s.accumulated : 0;
        return accumulated >= WORKOUT_CAP_MS ? s : { startedAt: Date.now(), accumulated, date: today };
      }),
    [],
  );
  const pause = useCallback(
    () =>
      setState((s) =>
        s.startedAt
          ? { ...s, startedAt: null, accumulated: Math.min(WORKOUT_CAP_MS, s.accumulated + Date.now() - s.startedAt) }
          : s,
      ),
    [],
  );
  const reset = useCallback(() => setState({ startedAt: null, accumulated: 0 }), []);

  return { elapsedSec, running, capped, date: state.date, start, pause, reset };
}

/* ───────────── 휴식 타이머 ───────────── */

export function useRestTimer() {
  const [endAt, setEndAt] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [label, setLabel] = useState('');
  useTick(endAt !== null);

  const remainingSec = endAt ? Math.max(0, Math.ceil((endAt - Date.now()) / 1000)) : 0;

  useEffect(() => {
    if (endAt !== null && remainingSec <= 0) {
      vibrate(REST_VIBRATION);
      setEndAt(null);
    }
  }, [endAt, remainingSec]);

  const start = useCallback((sec: number, name = '') => {
    setEndAt(Date.now() + sec * 1000);
    setTotal(sec);
    setLabel(name);
  }, []);
  const adjust = useCallback((delta: number) => {
    setEndAt((e) => (e ? Math.max(Date.now() + 1000, e + delta * 1000) : e));
    setTotal((t) => Math.max(1, t + delta));
  }, []);
  const skip = useCallback(() => setEndAt(null), []);

  return { active: endAt !== null, remainingSec, total, label, start, adjust, skip };
}

/* ───────────── 마무리 유산소 15분 카운트다운 ───────────── */

const CARDIO_TIMER_KEY = 'vcut150.timer.cardio';

interface CardioTimerState {
  endAt: number | null; // 실행 중이면 종료 시각
  remainingMs: number; // 일시정지 상태의 남은 시간
}

const CARDIO_FULL: CardioTimerState = { endAt: null, remainingMs: CARDIO_SEC * 1000 };

function loadCardioTimer(): CardioTimerState {
  try {
    const s = JSON.parse(localStorage.getItem(CARDIO_TIMER_KEY) ?? 'null') as CardioTimerState | null;
    if (s && (s.endAt !== null || s.remainingMs > 0)) return s;
  } catch {
    /* ignore */
  }
  return CARDIO_FULL;
}

export function useCardioTimer(onComplete: () => void) {
  const [state, setState] = useState<CardioTimerState>(loadCardioTimer);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;
  const running = state.endAt !== null;
  useTick(running);

  useEffect(() => {
    localStorage.setItem(CARDIO_TIMER_KEY, JSON.stringify(state));
  }, [state]);

  const remainingMs = state.endAt !== null ? Math.max(0, state.endAt - Date.now()) : state.remainingMs;
  const remainingSec = Math.ceil(remainingMs / 1000);

  useEffect(() => {
    if (running && remainingSec <= 0) {
      setState({ endAt: null, remainingMs: 0 });
      vibrate([400, 100, 400, 100, 400]);
      completeRef.current();
    }
  }, [running, remainingSec]);

  const start = useCallback(
    () =>
      setState((s) =>
        s.endAt !== null ? s : { ...s, endAt: Date.now() + (s.remainingMs > 0 ? s.remainingMs : CARDIO_SEC * 1000) },
      ),
    [],
  );
  const pause = useCallback(
    () => setState((s) => (s.endAt !== null ? { endAt: null, remainingMs: Math.max(1, s.endAt - Date.now()) } : s)),
    [],
  );
  const reset = useCallback(() => setState(CARDIO_FULL), []);

  return { running, remainingSec, finished: !running && remainingSec === 0, start, pause, reset };
}

/* ───────────── 스토맥 배큠 인터벌 ───────────── */

export type VacuumPhase = 'hold' | 'rest';

interface VacuumStep {
  phase: VacuumPhase;
  round: number;
  sec: number;
}

const VACUUM_STEPS: VacuumStep[] = Array.from({ length: VACUUM_ROUNDS }, (_, i) => [
  { phase: 'hold' as const, round: i + 1, sec: VACUUM_HOLD_SEC },
  ...(i < VACUUM_ROUNDS - 1 ? [{ phase: 'rest' as const, round: i + 1, sec: VACUUM_REST_SEC }] : []),
]).flat();

const VACUUM_TOTAL = VACUUM_STEPS.reduce((a, s) => a + s.sec, 0);

export function useVacuumTimer(onComplete: () => void) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const lastStepRef = useRef(-1);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;
  useTick(startedAt !== null);

  const elapsed = startedAt ? (Date.now() - startedAt) / 1000 : 0;

  let acc = 0;
  let stepIndex = -1;
  let stepRemaining = 0;
  if (startedAt) {
    for (let i = 0; i < VACUUM_STEPS.length; i++) {
      if (elapsed < acc + VACUUM_STEPS[i].sec) {
        stepIndex = i;
        stepRemaining = Math.ceil(acc + VACUUM_STEPS[i].sec - elapsed);
        break;
      }
      acc += VACUUM_STEPS[i].sec;
    }
  }

  useEffect(() => {
    if (!startedAt) return;
    if (stepIndex === -1) {
      vibrate([400, 100, 400, 100, 400]);
      setStartedAt(null);
      setFinished(true);
      lastStepRef.current = -1;
      completeRef.current();
    } else if (stepIndex !== lastStepRef.current) {
      if (lastStepRef.current !== -1) vibrate(VACUUM_STEPS[stepIndex].phase === 'hold' ? [300] : [150, 80, 150]);
      lastStepRef.current = stepIndex;
    }
  }, [startedAt, stepIndex]);

  const start = useCallback(() => {
    lastStepRef.current = -1;
    setFinished(false);
    setStartedAt(Date.now());
    vibrate(200);
  }, []);
  const stop = useCallback(() => {
    setStartedAt(null);
    lastStepRef.current = -1;
  }, []);

  const step = stepIndex >= 0 ? VACUUM_STEPS[stepIndex] : null;
  return {
    running: startedAt !== null,
    finished,
    phase: step?.phase ?? null,
    round: step?.round ?? 0,
    stepRemaining,
    stepTotal: step?.sec ?? 0,
    progress: startedAt ? Math.min(1, elapsed / VACUUM_TOTAL) : finished ? 1 : 0,
    start,
    stop,
  };
}

export type WorkoutTimer = ReturnType<typeof useWorkoutTimer>;
export type RestTimer = ReturnType<typeof useRestTimer>;
export type CardioTimer = ReturnType<typeof useCardioTimer>;
export type VacuumTimer = ReturnType<typeof useVacuumTimer>;
