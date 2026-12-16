import type { AppData, DailyLog, DayKey, DietLog, Exercise, HabitLog, Routine, WorkoutLog } from '../types';
import { BASELINE, CARDIO_DAYS, DEFAULT_ROUTINES, ROUTINES_VERSION } from '../data/presets';
import { addDays, dayKeyOf, isSunday, todayISO } from './date';

export const STORAGE_KEY = 'vcut150.data.v1';

export const emptyDiet = (): DietLog => ({
  breakfast: false,
  eggsToDinner: false,
  lunch: false,
  lunchProtein: null,
  snack: false,
  preWorkout: false,
  dinner: false,
  beefSwap: false,
});

export const emptyHabits = (): HabitLog => ({ creatine: false, water3L: false, vacuum: false, cardio15m: false });

export const emptyDaily = (date: string): DailyLog => ({
  date,
  diet: emptyDiet(),
  habits: emptyHabits(),
  updatedAt: 0,
});

export function createInitialData(): AppData {
  return {
    version: 1,
    routines: structuredClone(DEFAULT_ROUTINES),
    routinesUpdatedAt: 0,
    routinesVersion: ROUTINES_VERSION,
    workouts: {},
    daily: {},
    updatedAt: Date.now(),
  };
}

/**
 * 저장된 루틴을 최신 프리셋으로 단계별 이관.
 * 사용자가 직접 바꾼 값은 건드리지 않고, 옛 기본값 그대로인 항목만 바꾼다.
 */
function migrateRoutines(routines: Record<DayKey, Routine>, from: number): Record<DayKey, Routine> {
  const next = structuredClone(routines);
  if (from < 2) migrateToV2(next);
  if (from < 3) migrateToV3(next);
  return next;
}

/** v2: 보조 종목 휴식 60 → 45초, 주말 운동 OFF */
function migrateToV2(next: Record<DayKey, Routine>) {
  for (const day of Object.keys(DEFAULT_ROUTINES) as DayKey[]) {
    const preset = DEFAULT_ROUTINES[day];
    const shortened = new Set(
      [...preset.exercises, ...(preset.altExercises ?? [])].filter((e) => e.restSec === 45).map((e) => e.id),
    );
    for (const e of [...next[day].exercises, ...(next[day].altExercises ?? [])]) {
      if (shortened.has(e.id) && e.restSec === 60) e.restSec = 45;
    }
  }
  if (next.weekend.title === '주말 유산소 & 회복') next.weekend.title = DEFAULT_ROUTINES.weekend.title;
}

/** v3: 루마니안 데드리프트(wed-3) 휴식 45 → 90초 복구, 스트랩 메모 추가 */
function migrateToV3(next: Record<DayKey, Routine>) {
  const preset = DEFAULT_ROUTINES.wed.exercises.find((e) => e.id === 'wed-3');
  const target = next.wed.exercises.find((e) => e.id === 'wed-3');
  if (!preset || !target) return;
  if (target.restSec === 45) target.restSec = preset.restSec;
  if (!target.memo || target.memo === '후면 사슬·기립근') target.memo = preset.memo;
}

/** 저장된 데이터의 누락 필드 보정 + 구버전 이관 */
export function normalizeData(raw: unknown): AppData {
  const base = createInitialData();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<AppData>;
  const stored = { ...base.routines, ...(r.routines ?? {}) } as Record<DayKey, Routine>;
  const from = r.routinesVersion ?? 1;
  const routines = from < ROUTINES_VERSION ? migrateRoutines(stored, from) : stored;
  const daily: Record<string, DailyLog> = {};
  for (const [k, d] of Object.entries(r.daily ?? {})) {
    daily[k] = {
      ...emptyDaily(k),
      ...d,
      diet: { ...emptyDiet(), ...(d?.diet ?? {}) },
      habits: { ...emptyHabits(), ...(d?.habits ?? {}), water3L: d?.habits?.water3L ?? d?.habits?.water ?? false },
    };
  }
  return {
    version: 1,
    routines,
    routinesUpdatedAt: r.routinesUpdatedAt ?? 0,
    routinesVersion: ROUTINES_VERSION,
    workouts: r.workouts ?? {},
    daily,
    updatedAt: r.updatedAt ?? Date.now(),
  };
}

export function loadLocal(): AppData {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    return s ? normalizeData(JSON.parse(s)) : createInitialData();
  } catch {
    return createInitialData();
  }
}

export function saveLocal(data: AppData) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/** 레코드 단위 updatedAt 비교 병합 (폰 ↔ PC 동시 사용 대비) */
export function mergeData(local: AppData, remote: AppData): AppData {
  const pick = <T extends { updatedAt: number }>(a: Record<string, T>, b: Record<string, T>) => {
    const out: Record<string, T> = { ...a };
    for (const [k, v] of Object.entries(b)) {
      if (!out[k] || (v.updatedAt ?? 0) > (out[k].updatedAt ?? 0)) out[k] = v;
    }
    return out;
  };
  const remoteRoutinesNewer = (remote.routinesUpdatedAt ?? 0) > (local.routinesUpdatedAt ?? 0);
  return {
    version: 1,
    routines: remoteRoutinesNewer ? remote.routines : local.routines,
    routinesUpdatedAt: Math.max(local.routinesUpdatedAt ?? 0, remote.routinesUpdatedAt ?? 0),
    routinesVersion: ROUTINES_VERSION,
    workouts: pick(local.workouts, remote.workouts),
    daily: pick(local.daily, remote.daily),
    updatedAt: Date.now(),
  };
}

export const workoutKey = (date: string, day: DayKey) => `${date}:${day}`;

export function activeExercises(routine: Routine, altMode: boolean): Exercise[] {
  return altMode && routine.altExercises?.length ? routine.altExercises : routine.exercises;
}

export function newWorkout(date: string, day: DayKey, altMode = false): WorkoutLog {
  return {
    key: workoutKey(date, day),
    date,
    day,
    altMode,
    exercises: {},
    durationSec: 0,
    note: '',
    completed: false,
    updatedAt: Date.now(),
  };
}

/* ───────────── 샘플 데모 데이터 ───────────── */

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function createDemoData(current: AppData, days = 49): AppData {
  const rnd = seeded(150);
  const today = todayISO();
  const data: AppData = { ...structuredClone(current), workouts: {}, daily: {} };
  const start = addDays(today, -days);
  const sessionCount: Record<string, number> = {};

  for (let i = 0; i < days; i++) {
    const date = addDays(start, i);
    const trend = BASELINE.weight - i * 0.075; // 주당 약 -0.5kg
    const weight = Math.round((trend + (rnd() - 0.5) * 0.8) * 10) / 10;
    const day = dayKeyOf(date);
    const daily: DailyLog = {
      ...emptyDaily(date),
      weight,
      sleep: Math.round((6 + rnd() * 2) * 2) / 2,
      ...(isSunday(date) ? { waist: Math.round((90 - i * 0.06 + (rnd() - 0.5) * 0.6) * 10) / 10 } : {}),
      diet: {
        breakfast: rnd() > 0.1,
        eggsToDinner: rnd() > 0.8,
        lunch: rnd() > 0.1,
        lunchProtein: (['tuna', 'tofu', 'egg'] as const)[Math.floor(rnd() * 3)],
        snack: rnd() > 0.2,
        preWorkout: day !== 'weekend' && rnd() > 0.2,
        dinner: rnd() > 0.1,
        beefSwap: rnd() > 0.85,
      },
      habits: { creatine: rnd() > 0.1, water3L: rnd() > 0.3, vacuum: rnd() > 0.4, cardio15m: CARDIO_DAYS.includes(day) && rnd() > 0.2 },
      updatedAt: Date.now(),
    };
    data.daily[date] = daily;

    if (day === 'weekend') continue; // 주말은 운동 OFF
    const w = newWorkout(date, day);
    const n = (sessionCount[day] = (sessionCount[day] ?? 0) + 1);
    for (const exercise of data.routines[day].exercises) {
      const baseKg = exercise.isMain ? 50 : 25;
      // 메인 종목: 마지막 2회는 약간 하락시켜 근손실 경보 데모
      const dropping = exercise.isMain && day === 'mon' && n >= 6;
      const kg = baseKg + Math.floor(n / 2) * 2.5 - (dropping ? (n - 5) * 2.5 : 0);
      w.exercises[exercise.id] = {
        exerciseId: exercise.id,
        name: exercise.name,
        isMain: !!exercise.isMain,
        sets: Array.from({ length: exercise.sets }, (_, si) => ({
          kg,
          reps: Math.max(exercise.repRange[0], exercise.repRange[1] - (si > 1 ? 1 : 0) - (rnd() > 0.7 ? 1 : 0)),
          rir: (si === exercise.sets - 1 ? 1 : 2) as 1 | 2,
          done: true,
        })),
      };
    }
    w.durationSec = 52 * 60 + Math.floor(rnd() * 10 * 60);
    w.completed = true;
    w.updatedAt = Date.now();
    data.workouts[w.key] = w;
  }
  data.updatedAt = Date.now();
  return data;
}

export function resetLogs(current: AppData): AppData {
  return { ...current, workouts: {}, daily: {}, updatedAt: Date.now() };
}
