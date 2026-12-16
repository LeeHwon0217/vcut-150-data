import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Card, IconButton } from './ui';

const MAX_MIN = 300;

interface Props {
  /** 표시할 분 (0이면 기록 없음) */
  minutes: number;
  /** 직접 수정한 값인지 */
  manual: boolean;
  /** 타이머로 되돌릴 수 있을 때만 전달 */
  onUseTimer?: () => void;
  onChange: (minutes: number) => void;
}

/** 총 운동 시간(분) 직접 수정 */
export function DurationEditor({ minutes, manual, onUseTimer, onChange }: Props) {
  const [text, setText] = useState<string | null>(null);

  const save = (v: number) => onChange(Math.min(MAX_MIN, Math.max(1, v)));
  const commit = () => {
    const v = parseInt(text ?? '', 10);
    if (v > 0 && v !== minutes) save(v);
    setText(null);
  };

  return (
    <Card className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="text-sm font-bold">총 운동 시간</div>
        {manual && onUseTimer ? (
          <button type="button" onClick={onUseTimer} className="text-[11px] text-zinc-400 underline">
            타이머 값 쓰기
          </button>
        ) : (
          <div className="text-[11px] text-zinc-500">{manual ? '직접 수정됨' : '숫자를 탭해 수정'}</div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <IconButton label="운동 시간 5분 감소" onClick={() => save(minutes - 5)} disabled={minutes <= 1}>
          <Minus size={18} />
        </IconButton>
        <label className="flex min-h-[44px] items-center rounded-xl border border-zinc-700 bg-zinc-950 px-2 focus-within:border-green-500">
          <input
            type="text"
            inputMode="numeric"
            enterKeyHint="done"
            aria-label="총 운동 시간(분)"
            value={text ?? (minutes || '')}
            placeholder="-"
            onFocus={(e) => e.target.select()}
            onChange={(e) => setText(e.target.value.replace(/\D/g, '').slice(0, 3))}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className="w-12 bg-transparent text-center text-lg font-bold tabular-nums outline-none"
          />
          <span className="text-xs text-zinc-500">분</span>
        </label>
        <IconButton label="운동 시간 5분 증가" onClick={() => save(minutes + 5)} disabled={minutes >= MAX_MIN}>
          <Plus size={18} />
        </IconButton>
      </div>
    </Card>
  );
}
