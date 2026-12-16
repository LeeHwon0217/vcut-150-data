import { useEffect, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { addDays, formatKoreanDate, todayISO } from '../utils/date';

export function cx(...xs: (string | false | null | undefined)[]) {
  return xs.filter(Boolean).join(' ');
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4', className)}>{children}</section>;
}

export function Badge({ children, tone = 'zinc' }: { children: ReactNode; tone?: 'zinc' | 'green' | 'yellow' | 'red' | 'orange' | 'sky' }) {
  const tones = {
    zinc: 'bg-zinc-800 text-zinc-300 border-zinc-700',
    green: 'bg-green-500/15 text-green-400 border-green-500/40',
    yellow: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40',
    red: 'bg-red-500/15 text-red-400 border-red-500/40',
    orange: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
    sky: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  };
  return <span className={cx('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold', tones[tone])}>{children}</span>;
}

/** 큰 터치 토글 버튼 */
export function BigToggle({
  on,
  onClick,
  children,
  className,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cx(
        'min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold transition active:scale-[0.97]',
        on ? 'border-green-500 bg-green-500/20 text-green-300' : 'border-zinc-700 bg-zinc-800/60 text-zinc-300',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function IconButton({
  onClick,
  children,
  label,
  className,
  disabled,
}: {
  onClick: () => void;
  children: ReactNode;
  label: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-zinc-800 text-zinc-100 active:scale-95 active:bg-zinc-700 disabled:opacity-40',
        className,
      )}
    >
      {children}
    </button>
  );
}

const round = (v: number, step: number) => Math.round(v / step) * step;
const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace(/\.0$/, ''));

/** ± 스테퍼 + 숫자 탭 직접 수정 */
export function Stepper({
  value,
  step,
  onChange,
  unit,
  min = 0,
  decimals = 1,
  className,
}: {
  value: number;
  step: number;
  onChange: (v: number) => void;
  unit?: string;
  min?: number;
  decimals?: number;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(String(value));
  useEffect(() => {
    if (!editing) setText(fmt(value));
  }, [value, editing]);

  const commit = () => {
    setEditing(false);
    const v = parseFloat(text.replace(',', '.'));
    if (!Number.isNaN(v)) onChange(Math.max(min, Number(v.toFixed(decimals))));
  };

  return (
    <div className={cx('flex items-center gap-1', className)}>
      <IconButton label="감소" onClick={() => onChange(Math.max(min, Number(round(value - step, step).toFixed(decimals))))}>
        <Minus size={18} />
      </IconButton>
      {editing ? (
        <input
          autoFocus
          inputMode="decimal"
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
          className="min-h-[44px] w-16 rounded-xl border border-green-500 bg-zinc-950 text-center text-lg font-bold tabular-nums outline-none"
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="min-h-[44px] min-w-[4rem] flex-1 rounded-xl bg-zinc-950 px-1 text-center text-lg font-bold tabular-nums"
        >
          {fmt(value)}
          {unit && <span className="ml-0.5 text-xs font-normal text-zinc-500">{unit}</span>}
        </button>
      )}
      <IconButton label="증가" onClick={() => onChange(Number(round(value + step, step).toFixed(decimals)))}>
        <Plus size={18} />
      </IconButton>
    </div>
  );
}

/** 값이 비어 있을 수 있는 빠른 숫자 입력 (체중·수면·허리) */
export function QuickNumber({
  label,
  value,
  fallback,
  step,
  unit,
  onChange,
  highlight,
  hint,
}: {
  label: string;
  value: number | undefined;
  fallback: number;
  step: number;
  unit: string;
  onChange: (v: number | undefined) => void;
  highlight?: boolean;
  hint?: string;
}) {
  return (
    <div className={cx('rounded-xl border p-3', highlight ? 'border-sky-500/60 bg-sky-500/10' : 'border-zinc-800 bg-zinc-950/50')}>
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className={cx('font-semibold', highlight ? 'text-sky-300' : 'text-zinc-400')}>
          {label}
          {hint && <span className="ml-1 font-normal text-zinc-500">{hint}</span>}
        </span>
        {value !== undefined ? (
          <button type="button" onClick={() => onChange(undefined)} className="text-zinc-500 underline">
            지우기
          </button>
        ) : (
          <span className="text-zinc-600">미입력 · 탭해서 시작</span>
        )}
      </div>
      <Stepper value={value ?? fallback} step={step} unit={unit} onChange={(v) => onChange(v)} />
    </div>
  );
}

export function DateNav({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  const today = todayISO();
  return (
    <div className="flex items-center gap-2">
      <IconButton label="이전 날짜" onClick={() => onChange(addDays(date, -1))}>
        <ChevronLeft size={20} />
      </IconButton>
      <label className="relative flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-zinc-900 font-bold">
        {formatKoreanDate(date)}
        {date === today && <span className="ml-2 text-xs font-semibold text-green-400">오늘</span>}
        <input
          type="date"
          value={date}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="absolute inset-0 opacity-0"
          aria-label="날짜 선택"
        />
      </label>
      <IconButton label="다음 날짜" onClick={() => onChange(addDays(date, 1))}>
        <ChevronRight size={20} />
      </IconButton>
      {date !== today && (
        <button type="button" onClick={() => onChange(today)} className="min-h-[44px] rounded-xl bg-zinc-800 px-3 text-xs font-semibold">
          오늘
        </button>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-zinc-800 bg-zinc-950 p-4 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="min-h-[44px] px-3 text-sm text-zinc-400">
            닫기
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
