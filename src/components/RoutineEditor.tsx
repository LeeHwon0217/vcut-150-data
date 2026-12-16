import { useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { DayKey, Exercise, Routine } from '../types';
import { useStore } from '../store/AppStore';
import { DAY_LABELS, DAY_ORDER, DEFAULT_ROUTINES } from '../data/presets';
import { Modal, cx } from './ui';

const field = 'min-h-[40px] w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 text-sm outline-none focus:border-green-500';

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-[11px] text-zinc-500">
      {label}
      <input type="number" inputMode="numeric" value={value} onChange={(e) => onChange(Number(e.target.value) || 0)} className={field} />
    </label>
  );
}

function ExerciseEditor({ ex, onChange, onRemove }: { ex: Exercise; onChange: (e: Exercise) => void; onRemove: () => void }) {
  return (
    <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900 p-3">
      <div className="flex gap-2">
        <input value={ex.name} onChange={(e) => onChange({ ...ex, name: e.target.value })} className={field} placeholder="종목명" />
        <button type="button" onClick={onRemove} className="min-h-[40px] rounded-lg bg-zinc-800 px-3 text-red-400" aria-label="삭제">
          <Trash2 size={16} />
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <NumberField label="세트" value={ex.sets} onChange={(sets) => onChange({ ...ex, sets: Math.max(1, sets) })} />
        <NumberField label="최소회" value={ex.repRange[0]} onChange={(v) => onChange({ ...ex, repRange: [v, Math.max(v, ex.repRange[1])] })} />
        <NumberField label="최대회" value={ex.repRange[1]} onChange={(v) => onChange({ ...ex, repRange: [Math.min(ex.repRange[0], v), v] })} />
        <NumberField label="휴식(초)" value={ex.restSec} onChange={(restSec) => onChange({ ...ex, restSec })} />
      </div>
      <input value={ex.memo} onChange={(e) => onChange({ ...ex, memo: e.target.value })} className={field} placeholder="기구 세팅 메모" />
      <label className="flex items-center gap-2 text-xs text-zinc-400">
        <input type="checkbox" checked={!!ex.isMain} onChange={(e) => onChange({ ...ex, isMain: e.target.checked || undefined })} />
        MAIN 종목 (근손실 경보·1RM 차트 대상)
      </label>
    </div>
  );
}

export function RoutineEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, update, toast } = useStore();
  const [day, setDay] = useState<DayKey>('mon');
  const [alt, setAlt] = useState(false);
  const [draft, setDraft] = useState<Routine>(() => structuredClone(data.routines.mon));

  const select = (d: DayKey) => {
    setDay(d);
    setAlt(false);
    setDraft(structuredClone(data.routines[d]));
  };

  const list = alt ? draft.altExercises ?? [] : draft.exercises;
  const setList = (next: Exercise[]) => setDraft((r) => (alt ? { ...r, altExercises: next } : { ...r, exercises: next }));

  const save = () => {
    update((d) => {
      d.routines[day] = draft;
      d.routinesUpdatedAt = Date.now();
    });
    toast(`${DAY_LABELS[day]} 루틴 저장`, 'ok');
  };

  return (
    <Modal open={open} onClose={onClose} title="루틴 편집">
      <div className="mb-3 grid grid-cols-6 gap-1">
        {DAY_ORDER.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => select(d)}
            className={cx('min-h-[40px] rounded-lg text-sm font-bold', d === day ? 'bg-zinc-100 text-zinc-950' : 'bg-zinc-900 text-zinc-400')}
          >
            {DAY_LABELS[d]}
          </button>
        ))}
      </div>
      {draft.altExercises && (
        <div className="mb-3 grid grid-cols-2 gap-1">
          {[false, true].map((a) => (
            <button
              key={String(a)}
              type="button"
              onClick={() => setAlt(a)}
              className={cx('min-h-[40px] rounded-lg text-xs font-bold', alt === a ? 'bg-orange-500 text-zinc-950' : 'bg-zinc-900 text-zinc-400')}
            >
              {a ? '대체 모드' : '기본 모드'}
            </button>
          ))}
        </div>
      )}
      <input
        value={alt ? draft.altTitle ?? '' : draft.title}
        onChange={(e) => setDraft((r) => (alt ? { ...r, altTitle: e.target.value } : { ...r, title: e.target.value }))}
        className={cx(field, 'mb-3 font-bold')}
        placeholder="루틴 제목"
      />
      <div className="space-y-2">
        {list.map((ex, i) => (
          <ExerciseEditor
            key={ex.id}
            ex={ex}
            onChange={(e) => setList(list.map((x, j) => (j === i ? e : x)))}
            onRemove={() => setList(list.filter((_, j) => j !== i))}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={() =>
          setList([...list, { id: `${day}-${Date.now().toString(36)}`, name: '새 종목', sets: 3, repRange: [10, 12], restSec: 60, memo: '' }])
        }
        className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl border border-dashed border-zinc-700 text-sm text-zinc-400"
      >
        <Plus size={16} /> 종목 추가
      </button>
      <div className="mt-4 grid grid-cols-[auto_1fr] gap-2">
        <button
          type="button"
          onClick={() => {
            if (confirm(`${DAY_LABELS[day]} 루틴을 기본 프리셋으로 되돌릴까요?`)) setDraft(structuredClone(DEFAULT_ROUTINES[day]));
          }}
          className="flex min-h-[48px] items-center gap-1 rounded-xl bg-zinc-800 px-3 text-sm"
        >
          <RotateCcw size={16} /> 기본값
        </button>
        <button type="button" onClick={save} className="min-h-[48px] rounded-xl bg-green-500 font-bold text-zinc-950">
          저장
        </button>
      </div>
    </Modal>
  );
}
