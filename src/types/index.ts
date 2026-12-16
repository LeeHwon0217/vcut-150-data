export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'weekend';

export interface Exercise {
  id: string;
  name: string;
  isMain?: boolean;
  sets: number;
  repRange: [number, number];
  restSec: number;
  memo: string;
}

export interface Routine {
  day: DayKey;
  title: string;
  exercises: Exercise[];
  /** 수요일 가슴 근육통 대체 모드 */
  altTitle?: string;
  altExercises?: Exercise[];
}

export type Rir = 0 | 1 | 2 | 3;

export interface SetLog {
  kg: number;
  reps: number;
  rir: Rir | null;
  done: boolean;
}

export interface ExerciseLog {
  exerciseId: string;
  name: string;
  isMain: boolean;
  sets: SetLog[];
}

export interface WorkoutLog {
  /** `${date}:${day}` */
  key: string;
  date: string; // YYYY-MM-DD
  day: DayKey;
  altMode: boolean;
  exercises: Record<string, ExerciseLog>;
  durationSec: number;
  /** 사용자가 운동 시간을 직접 수정함 → 완료 저장 시 타이머 값으로 덮어쓰지 않음 */
  durationManual?: boolean;
  note: string;
  completed: boolean;
  /** @deprecated 구버전 주말 유산소 40분 기록 (호환용) */
  cardioDone?: boolean;
  updatedAt: number;
}

export type LunchProtein = 'tuna' | 'tofu' | 'egg';

export interface DietLog {
  breakfast: boolean;
  eggsToDinner: boolean;
  lunch: boolean;
  lunchProtein: LunchProtein | null;
  snack: boolean;
  preWorkout: boolean;
  dinner: boolean;
  beefSwap: boolean;
}

export interface HabitLog {
  creatine: boolean;
  water3L: boolean;
  vacuum: boolean;
  /** 마무리 유산소 15분 (월·화·목·금) */
  cardio15m?: boolean;
  /** @deprecated 구버전 키 — 로드 시 water3L로 이관 */
  water?: boolean;
  /** @deprecated 만 보 (구버전 키) */
  steps?: boolean;
  /** @deprecated 만 보 */
  steps10k?: boolean;
}

export interface DailyLog {
  date: string;
  weight?: number;
  sleep?: number;
  waist?: number;
  diet: DietLog;
  habits: HabitLog;
  updatedAt: number;
}

export interface Baseline {
  height: number;
  weight: number;
  smm: number;
  bfm: number;
  pbf: number;
}

export interface Target {
  weight: number;
  pbf: number;
}

export interface AppData {
  version: 1;
  routines: Record<DayKey, Routine>;
  routinesUpdatedAt: number;
  /** 프리셋 개편 버전 (없으면 1) */
  routinesVersion?: number;
  workouts: Record<string, WorkoutLog>;
  daily: Record<string, DailyLog>;
  updatedAt: number;
}

export interface GitHubConfig {
  owner: string;
  repo: string;
  path: string;
  token: string;
  branch?: string;
}

export type SyncStatus = 'idle' | 'syncing' | 'ok' | 'error';

export interface SyncState {
  status: SyncStatus;
  lastSyncAt: number | null;
  message: string;
}
