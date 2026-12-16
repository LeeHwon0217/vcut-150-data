import { useState } from 'react';
import { AlertTriangle, Check, Copy, Pencil, TrendingUp } from 'lucide-react';
import type { Exercise, Rir, SetLog } from '../types';
import type { HistoryEntry } from '../utils/analytics';
import { Badge, Card, Stepper, cx } from './ui';

export function buildSets(exercise: Exercise, prev: HistoryEntry | null, existing?: SetLog[]): SetLog[] {
  return Array.from({ length: exercise.sets }, (_, i) => {
    if (existing?.[i]) return existing[i];
    const p = prev?.log.sets[i] ?? prev?.log.sets[prev.log.sets.length - 1];
    return { kg: p?.kg ?? 0, reps: exercise.repRange[0], rir: null, done: false };
  });
}

const fmtSet = (s: SetLog) => `${s.kg}kg × ${s.reps}${s.rir !== null ? ` (RIR ${s.rir})` : ''}`;

interface Props {
  exercise: Exercise;
  sets: SetLog[];
  prev: HistoryEntry | null;
  progress: boolean;
  dropAlert: boolean;
  superset: boolean;
  onSetChange: (index: number, patch: Partial<SetLog>) => void;
  onToggleDone: (index: number) => void;
  onCopyPrev: () => void;
  onMemoChange: (memo: string) => void;
}

export function ExerciseCard({ exercise, sets, prev, progress, dropAlert, superset, onSetChange, onToggleDone, onCopyPrev, onMemoChange }: Props) {
  const [editingMemo, setEditingMemo] = useState(false);
  const [memo, setMemo] = useState(exercise.memo);
  const doneCount = sets.filter((s) => s.done).length;
  const repLabel = exercise.repRange[0] === exercise.repRange[1] ? `${exercise.repRange[0]}회` : `${exercise.repRange[0]}~${exercise.repRange[1]}회`;

  return (
    <Card className={cx(doneCount === sets.length && sets.length > 0 && 'border-green-600/50')}>
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {exercise.isMain && <span className="rounded bg-green-500 px-1.5 py-0.5 text-[10px] font-black text-zinc-950">MAIN</span>}
            <h3 className="text-base font-bold leading-tight">{exercise.name}</h3>
            {superset && <Badge tone="sky">슈퍼세트 권장 (45분 컷)</Badge>}
          </div>
          <div className="mt-0.5 text-xs text-zinc-500">
            {exercise.sets}세트 · {repLabel} · 휴식 {exercise.restSec}초 · {doneCount}/{sets.length} 완료
          </div>
        </div>
      </div>

      {/* 기구 세팅 메모 (인라인 수정) */}
      {editingMemo ? (
        <div className="mt-2 flex gap-2">
          <input
            autoFocus
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onMemoChange(memo.trim());
                setEditingMemo(false);
              }
            }}
            className="min-h-[44px] flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-sm outline-none focus:border-green-500"
            placeholder="기구 세팅 메모"
          />
          <button
            type="button"
            onClick={() => {
              onMemoChange(memo.trim());
              setEditingMemo(false);
            }}
            className="min-h-[44px] rounded-xl bg-green-500 px-3 text-sm font-bold text-zinc-950"
          >
            저장
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setMemo(exercise.memo);
            setEditingMemo(true);
          }}
          className="mt-2 flex min-h-[36px] w-full items-center gap-2 rounded-lg bg-zinc-950/60 px-2 text-left text-xs text-amber-200/90"
        >
          <Pencil size={12} className="shrink-0 text-zinc-500" />
          {exercise.memo || <span className="text-zinc-600">기구 세팅 메모 추가</span>}
        </button>
      )}

      {/* 스마트 배지 */}
      {(progress || dropAlert) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {progress && (
            <Badge tone="green">
              <TrendingUp size={12} /> +2.5kg 증량 추천
            </Badge>
          )}
          {dropAlert && (
            <Badge tone="yellow">
              <AlertTriangle size={12} /> 중량 하락 감지: 수면·18:20 백설기·나트륨 점검
            </Badge>
          )}
        </div>
      )}

      {prev && (
        <button
          type="button"
          onClick={onCopyPrev}
          className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800/50 text-sm font-semibold active:scale-[0.98]"
        >
          <Copy size={16} /> 지난주 기록 복사 <span className="text-xs font-normal text-zinc-500">({prev.date.slice(5)})</span>
        </button>
      )}

      <div className="mt-3 space-y-3">
        {sets.map((s, i) => {
          const p = prev?.log.sets[i];
          return (
            <div key={i} className={cx('rounded-xl p-2', s.done ? 'bg-green-500/10' : 'bg-zinc-950/40')}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-bold text-zinc-300">{i + 1}세트</span>
                <span className="text-zinc-500">{p ? `지난주: ${fmtSet(p)}` : '지난 기록 없음'}</span>
              </div>
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <div className="space-y-1.5">
                  <Stepper value={s.kg} step={2.5} unit="kg" onChange={(kg) => onSetChange(i, { kg })} />
                  <Stepper value={s.reps} step={1} unit="회" decimals={0} onChange={(reps) => onSetChange(i, { reps })} />
                </div>
                <button
                  type="button"
                  onClick={() => onToggleDone(i)}
                  aria-label={`${i + 1}세트 완료`}
                  className={cx(
                    'flex w-16 flex-col items-center justify-center gap-1 rounded-xl text-xs font-bold active:scale-95',
                    s.done ? 'bg-green-500 text-zinc-950' : 'border-2 border-dashed border-zinc-600 text-zinc-400',
                  )}
                >
                  <Check size={26} strokeWidth={3} />
                  {s.done ? '완료' : '체크'}
                </button>
              </div>
              <div className="mt-1.5 grid grid-cols-5 items-center gap-1">
                <span className="text-center text-[11px] font-semibold text-zinc-500">RIR</span>
                {([0, 1, 2, 3] as Rir[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onSetChange(i, { rir: s.rir === r ? null : r })}
                    className={cx(
                      'min-h-[44px] rounded-lg text-sm font-bold active:scale-95',
                      s.rir === r ? 'bg-sky-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300',
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
