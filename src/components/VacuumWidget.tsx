import { Wind } from 'lucide-react';
import type { VacuumTimer } from '../hooks/useTimers';
import { VACUUM_HOLD_SEC, VACUUM_REST_SEC, VACUUM_ROUNDS } from '../data/presets';
import { Badge, Card, cx } from './ui';

export function VacuumWidget({ timer, doneToday }: { timer: VacuumTimer; doneToday: boolean }) {
  const isHold = timer.phase === 'hold';
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-bold">
          <Wind size={18} className="text-sky-400" />
          공복 스토맥 배큠
        </h3>
        {doneToday ? <Badge tone="green">오늘 완료 ✓</Badge> : <Badge>{`${VACUUM_HOLD_SEC}초 홀드 → ${VACUUM_REST_SEC}초 휴식 × ${VACUUM_ROUNDS}`}</Badge>}
      </div>

      {!timer.running && <p className="mb-3 text-xs text-zinc-500">아침 기상 직후 공복에 집에서 · 완료하면 오늘 습관에 자동 체크</p>}

      {timer.running ? (
        <div className="text-center">
          <div className={cx('text-sm font-bold', isHold ? 'text-sky-300' : 'text-zinc-400')}>
            {isHold ? '홀드 — 배꼽을 등에 붙이듯' : '휴식 — 호흡 회복'} · {timer.round}/{VACUUM_ROUNDS}세트
          </div>
          <div className={cx('my-2 font-mono text-5xl font-black tabular-nums', isHold ? 'text-sky-200' : 'text-zinc-300')}>{timer.stepRemaining}</div>
          <div className="mb-1 h-2 overflow-hidden rounded-full bg-zinc-800">
            <div
              className={cx('h-full transition-all', isHold ? 'bg-sky-400' : 'bg-zinc-500')}
              style={{ width: `${(1 - timer.stepRemaining / Math.max(1, timer.stepTotal)) * 100}%` }}
            />
          </div>
          <div className="mb-3 h-1 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full bg-green-500 transition-all" style={{ width: `${timer.progress * 100}%` }} />
          </div>
          <button type="button" onClick={timer.stop} className="min-h-[44px] w-full rounded-xl bg-zinc-800 font-semibold">
            중단
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={timer.start}
          className="min-h-[52px] w-full rounded-xl bg-sky-500 text-base font-bold text-zinc-950 active:scale-[0.98]"
        >
          {timer.finished ? '다시 시작' : '배큠 인터벌 시작'}
        </button>
      )}
    </Card>
  );
}
