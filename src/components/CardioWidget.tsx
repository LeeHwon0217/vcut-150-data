import { Check, Footprints, Pause, Play, RotateCcw } from 'lucide-react';
import type { CardioTimer } from '../hooks/useTimers';
import { CARDIO_GUIDE, CARDIO_SEC } from '../data/presets';
import { formatClock } from '../utils/date';
import { BigToggle, Card, IconButton, cx } from './ui';

export function CardioWidget({ timer, done, onToggle }: { timer: CardioTimer; done: boolean; onToggle: () => void }) {
  return (
    <Card className={cx(done && 'border-green-600/50')}>
      <h3 className="flex items-center gap-2 font-bold">
        <Footprints size={18} className="text-cyan-400" />
        마무리 유산소 15분
      </h3>
      <p className="mt-1 text-xs text-zinc-400">{CARDIO_GUIDE}</p>

      <div className="my-3 flex items-center gap-2">
        <div className={cx('flex-1 font-mono text-4xl font-black tabular-nums', timer.running ? 'text-cyan-300' : 'text-zinc-200')}>
          {formatClock(timer.remainingSec)}
        </div>
        <button
          type="button"
          onClick={timer.running ? timer.pause : timer.start}
          aria-label={timer.running ? '유산소 일시정지' : '유산소 시작'}
          className={cx(
            'flex min-h-[52px] min-w-[64px] items-center justify-center rounded-xl active:scale-95',
            timer.running ? 'bg-zinc-800 text-zinc-100' : 'bg-cyan-400 text-zinc-950',
          )}
        >
          {timer.running ? <Pause size={22} /> : <Play size={22} />}
        </button>
        <IconButton label="유산소 리셋" onClick={timer.reset} className="min-h-[52px] min-w-[52px]">
          <RotateCcw size={18} />
        </IconButton>
      </div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-zinc-800">
        <div className="h-full bg-cyan-400 transition-all" style={{ width: `${(1 - timer.remainingSec / CARDIO_SEC) * 100}%` }} />
      </div>

      <BigToggle on={done} onClick={onToggle} className="flex min-h-[52px] w-full items-center justify-center gap-2 text-base">
        {done && <Check size={18} strokeWidth={3} />}
        유산소 15분 완료
      </BigToggle>
    </Card>
  );
}
