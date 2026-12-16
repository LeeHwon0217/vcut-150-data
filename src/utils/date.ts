import type { DayKey } from '../types';

const pad = (n: number) => String(n).padStart(2, '0');

/** 로컬 타임존 기준 YYYY-MM-DD */
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** YYYY-MM-DD → 로컬 자정 Date */
export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = parseISODate(s);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseISODate(a).getTime() - parseISODate(b).getTime()) / 86_400_000);
}

export function weekdayOf(s: string): number {
  return parseISODate(s).getDay(); // 0=일
}

export function isSunday(s: string): boolean {
  return weekdayOf(s) === 0;
}

export function isWeekend(s: string): boolean {
  const w = weekdayOf(s);
  return w === 0 || w === 6;
}

export function dayKeyOf(s: string): DayKey {
  const w = weekdayOf(s);
  return (['weekend', 'mon', 'tue', 'wed', 'thu', 'fri', 'weekend'] as const)[w];
}

/** 해당 날짜가 속한 주(월~일)의 월요일 */
export function mondayOf(s: string): string {
  const w = weekdayOf(s);
  return addDays(s, w === 0 ? -6 : 1 - w);
}

const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'];

export function formatKoreanDate(s: string): string {
  const d = parseISODate(s);
  return `${d.getMonth() + 1}/${d.getDate()} (${WEEKDAY_KO[d.getDay()]})`;
}

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

export function formatDateTime(ts: number): string {
  const d = new Date(ts);
  return `${toISODate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
