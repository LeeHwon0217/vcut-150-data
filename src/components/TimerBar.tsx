import { Pause, Play, RotateCcw, SkipForward, Timer } from 'lucide-react';
import type { RestTimer, WorkoutTimer } from '../hooks/useTimers';
import { WEIGHT_CUT_SEC, WORKOUT_LIMIT_SEC, WORKOUT_WARN_SEC } from '../data/presets';
import { formatClock } from '../utils/date';
import { cx } from './ui';

export function TimerBar({ workout, rest }: { workout: WorkoutTimer; rest: RestTimer }) {
  const t = workout.elapsedSec;
  const color = t > WORKOUT_LIMIT_SEC ? 'text-red-500' : t > WORKOUT_WARN_SEC ? 'text-orange-400' : t >= WEIGHT_CUT_SEC ? 'text-cyan-400' : 'text-zinc-50';
  const barColor = t > WORKOUT_LIMIT_SEC ? 'bg-red-500' : t > WORKOUT_WARN_SEC ? 'bg-orange-400' : t >= WEIGHT_CUT_SEC ? 'bg-cyan-400' : 'bg-green-500';
  const cutPct = (WEIGHT_CUT_SEC / WORKOUT_LIMIT_SEC) * 100;

  return (
    <div className="sticky top-0 z-30 -mx-4 border-b border-zinc-800 bg-zinc-950/95 px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur">
      <div className="flex items-center gap-2">
        <Timer size={18} className="text-zinc-500" />
        <div className={cx('flex-1 font-mono text-2xl font-black tabular-nums', color)}>
          {formatClock(t)}
          <span className="text-base font-semibold text-zinc-500"> / {formatClock(WORKOUT_LIMIT_SEC)}</span>
        </div>
        <button
          type="button"
          onClick={workout.running ? workout.pause : workout.start}
          className={cx(
            'flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl font-bold active:scale-95',
            workout.running ? 'bg-zinc-800 text-zinc-100' : 'bg-green-500 text-zinc-950',
          )}
          aria-label={workout.running ? '일시정지' : '시작'}
        >
          {workout.running ? <Pause size={20} /> : <Play size={20} />}
        </button>
        <button
          type="button"
          onClick={() => {
            if (t === 0 || confirm('운동 타이머를 리셋할까요?')) workout.reset();
          }}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-zinc-800 active:scale-95"
          aria-label="리셋"
        >
          <RotateCcw size={18} />
        </button>
      </div>
      <div className="relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-800">
        <div className={cx('h-full transition-all', barColor)} style={{ width: `${Math.min(100, (t / WORKOUT_LIMIT_SEC) * 100)}%` }} />
        <div className="absolute inset-y-0 w-0.5 bg-zinc-50" style={{ left: `${cutPct}%` }} />
      </div>
      <div className="relative mt-1 h-4 text-[11px] font-semibold tabular-nums">
        <span
          className={cx('absolute -translate-x-full whitespace-nowrap', t >= WEIGHT_CUT_SEC ? 'text-cyan-400' : 'text-zinc-400')}
          style={{ left: `${cutPct}%` }}
        >
          45:00 웨이트 컷
        </span>
        <span className={cx('absolute right-0', t > WORKOUT_LIMIT_SEC ? 'text-red-500' : 'text-zinc-400')}>60:00 마감</span>
      </div>

      {workout.capped && (
        <p className="mt-1 text-[11px] font-semibold text-red-400">90분 자동 정지됨 · 실제 운동 시간은 화면 아래에서 수정하세요</p>
      )}

      {rest.active && (
        <div className="mt-2 flex items-center gap-2 rounded-xl border border-sky-500/50 bg-sky-500/10 p-2">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[11px] text-sky-300">휴식 · {rest.label}</div>
            <div className="font-mono text-2xl font-black tabular-nums text-sky-200">{formatClock(rest.remainingSec)}</div>
          </div>
          <button type="button" onClick={() => rest.adjust(-15)} className="min-h-[44px] whitespace-nowrap rounded-xl bg-zinc-800 px-2.5 text-sm font-bold active:scale-95">
            -15초
          </button>
          <button type="button" onClick={() => rest.adjust(15)} className="min-h-[44px] whitespace-nowrap rounded-xl bg-zinc-800 px-2.5 text-sm font-bold active:scale-95">
            +15초
          </button>
          <button
            type="button"
            onClick={rest.skip}
            className="flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-xl bg-sky-500 px-2.5 text-sm font-bold text-zinc-950 active:scale-95"
          >
            <SkipForward size={16} />
            스킵
          </button>
        </div>
      )}
    </div>
  );
}
