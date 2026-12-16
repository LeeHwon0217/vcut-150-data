import type { AppData, DailyLog, Exercise, ExerciseLog, SetLog, WorkoutLog } from '../types';
import { addDays, diffDays, mondayOf } from './date';
import { CARDIO_DAYS, PROGRAM_DAYS, START_DATE, TARGET } from '../data/presets';

/* ───────────── e1RM ───────────── */

/** Epley 추정 1RM: kg × (1 + reps / 30) */
export function e1rm(kg: number, reps: number): number {
  if (kg <= 0 || reps <= 0) return 0;
  return kg * (1 + reps / 30);
}

export function bestE1rm(sets: SetLog[]): number {
  return sets.filter((s) => s.done).reduce((m, s) => Math.max(m, e1rm(s.kg, s.reps)), 0);
}

const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();

function matches(log: ExerciseLog, exercise: Exercise): boolean {
  return log.exerciseId === exercise.id || norm(log.name) === norm(exercise.name);
}

export interface HistoryEntry {
  date: string;
  log: ExerciseLog;
}

/** 같은 종목의 이전 기록 (date 이전, 완료 세트 1개 이상), 최신순 */
export function exerciseHistory(data: AppData, exercise: Exercise, beforeDate?: string): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  for (const w of Object.values(data.workouts)) {
    if (beforeDate && w.date >= beforeDate) continue;
    for (const log of Object.values(w.exercises)) {
      if (matches(log, exercise) && log.sets.some((s) => s.done)) {
        out.push({ date: w.date, log });
        break;
      }
    }
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function previousRecord(data: AppData, exercise: Exercise, date: string): HistoryEntry | null {
  return exerciseHistory(data, exercise, date)[0] ?? null;
}

/** 더블 프로그레션: 직전 기록에서 계획 세트 전부 repRange 상단 이상 + RIR ≥ 1 */
export function shouldProgress(prev: HistoryEntry | null, exercise: Exercise): boolean {
  if (!prev) return false;
  const done = prev.log.sets.filter((s) => s.done);
  if (done.length < exercise.sets) return false;
  return done.every((s) => s.reps >= exercise.repRange[1] && s.rir !== null && s.rir >= 1);
}

/** 근손실 경보: 메인 종목 최근 3회 세션 e1RM이 2회 연속 하락 */
export function strengthDropAlert(data: AppData, exercise: Exercise, date: string): boolean {
  if (!exercise.isMain) return false;
  const hist = exerciseHistory(data, exercise, date).slice(0, 3);
  if (hist.length < 3) return false;
  const [latest, mid, oldest] = hist.map((h) => bestE1rm(h.log.sets));
  return latest < mid && mid < oldest;
}

export function e1rmSeries(data: AppData, exercise: Exercise): { date: string; e1rm: number }[] {
  return exerciseHistory(data, exercise)
    .map((h) => ({ date: h.date, e1rm: Math.round(bestE1rm(h.log.sets) * 10) / 10 }))
    .filter((p) => p.e1rm > 0)
    .reverse();
}

/* ───────────── 체중 ───────────── */

export function weightEntries(daily: Record<string, DailyLog>): { date: string; weight: number }[] {
  return Object.values(daily)
    .filter((d): d is DailyLog & { weight: number } => typeof d.weight === 'number' && d.weight > 0)
    .map((d) => ({ date: d.date, weight: d.weight }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** [from, to] 구간 평균 체중 (기록 없으면 null) */
function avgBetween(entries: { date: string; weight: number }[], from: string, to: string): number | null {
  const xs = entries.filter((e) => e.date >= from && e.date <= to).map((e) => e.weight);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

/** 각 기록일 기준 7일 이동평균 */
export function movingAverage7(entries: { date: string; weight: number }[]) {
  return entries.map((e) => ({
    date: e.date,
    weight: e.weight,
    ma7: Math.round((avgBetween(entries, addDays(e.date, -6), e.date) ?? e.weight) * 100) / 100,
  }));
}

export function currentMA7(entries: { date: string; weight: number }[]): number | null {
  if (!entries.length) return null;
  const last = entries[entries.length - 1].date;
  return avgBetween(entries, addDays(last, -6), last);
}

export type SpeedLevel = 'green' | 'orange' | 'red' | 'neutral' | 'none';

export interface SpeedSignal {
  level: SpeedLevel;
  label: string;
  delta: number | null; // 최근 7일 평균 − 직전 7일 평균
}

export function weightSpeedSignal(entries: { date: string; weight: number }[]): SpeedSignal {
  if (!entries.length) return { level: 'none', label: '체중 기록이 필요합니다', delta: null };
  const end = entries[entries.length - 1].date;
  const w1 = avgBetween(entries, addDays(end, -6), end);
  const w2 = avgBetween(entries, addDays(end, -13), addDays(end, -7));
  const w3 = avgBetween(entries, addDays(end, -20), addDays(end, -14));
  if (w1 === null || w2 === null) return { level: 'none', label: '2주 이상 기록이 쌓이면 표시됩니다', delta: null };

  const delta = w1 - w2;
  const prevDelta = w3 !== null ? w2 - w3 : null;

  if (delta < -0.9) return { level: 'red', label: '감량 과속 — 근손실 주의', delta };
  if (delta > -0.2 && prevDelta !== null && prevDelta > -0.2)
    return { level: 'orange', label: '정체 감지 — 저녁 밥 130g을 두부·채소로 대체하거나 평일 유산소 20분으로 증량 고려', delta };
  if (delta <= -0.4 && delta >= -0.6) return { level: 'green', label: '최적 감량 속도', delta };
  if (delta < -0.6) return { level: 'neutral', label: '다소 빠름 — 컨디션 체크', delta };
  if (delta > -0.2) return { level: 'neutral', label: '감량 둔화 — 1주 더 관찰', delta };
  return { level: 'neutral', label: '다소 느림 — 활동량 유지', delta };
}

/** 2주 리피드: 이동평균이 14일 전 대비 1.0kg 이상 감소 */
export function refeedUnlocked(entries: { date: string; weight: number }[]): { unlocked: boolean; drop: number | null } {
  if (!entries.length) return { unlocked: false, drop: null };
  const end = entries[entries.length - 1].date;
  const nowMA = avgBetween(entries, addDays(end, -6), end);
  const ref = addDays(end, -14);
  const thenMA = avgBetween(entries, addDays(ref, -6), ref);
  if (nowMA === null || thenMA === null) return { unlocked: false, drop: null };
  const drop = thenMA - nowMA;
  return { unlocked: drop >= 1.0, drop };
}

/* ───────────── D-Day ───────────── */

export function programProgress(today: string) {
  const elapsed = Math.min(Math.max(diffDays(today, START_DATE) + 1, 0), PROGRAM_DAYS);
  return {
    dayNumber: elapsed,
    remaining: PROGRAM_DAYS - elapsed,
    endDate: addDays(START_DATE, PROGRAM_DAYS - 1),
    pct: (elapsed / PROGRAM_DAYS) * 100,
    started: diffDays(today, START_DATE) >= 0,
  };
}

export function weightProgressPct(current: number | null, baseline: number): number {
  if (current === null) return 0;
  const pct = ((baseline - current) / (baseline - TARGET.weight)) * 100;
  return Math.max(0, Math.min(100, pct));
}

/* ───────────── 참치 카운터 ───────────── */

export function weeklyTunaCount(daily: Record<string, DailyLog>, date: string): number {
  const mon = mondayOf(date);
  const sun = addDays(mon, 6);
  return Object.values(daily).filter((d) => d.date >= mon && d.date <= sun && d.diet.lunchProtein === 'tuna').length;
}

/* ───────────── 주간 습관 요약 (월~일) ───────────── */

export function weeklyHabits(daily: Record<string, DailyLog>, date: string) {
  const mon = mondayOf(date);
  const days = Array.from({ length: 7 }, (_, i) => daily[addDays(mon, i)]?.habits);
  const count = (key: 'vacuum' | 'creatine' | 'water3L') => days.filter((h) => h?.[key]).length;
  return {
    vacuum: count('vacuum'),
    creatine: count('creatine'),
    water3L: count('water3L'),
    // 요일을 바꿔 운동한 경우도 인정하되 평일만, 목표 4회까지 집계
    cardio15m: Math.min(CARDIO_DAYS.length, days.slice(0, 5).filter((h) => h?.cardio15m).length),
  };
}

/* ───────────── 기타 ───────────── */

export function waistSeries(daily: Record<string, DailyLog>) {
  return Object.values(daily)
    .filter((d) => typeof d.waist === 'number' && d.waist > 0)
    .map((d) => ({ date: d.date, waist: d.waist as number }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function lastWorkoutNote(data: AppData, day: WorkoutLog['day'], beforeDate: string): string | null {
  const ws = Object.values(data.workouts)
    .filter((w) => w.day === day && w.date < beforeDate && w.note.trim())
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  return ws[0]?.note ?? null;
}
