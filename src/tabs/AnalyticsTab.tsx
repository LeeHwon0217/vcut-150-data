import { useMemo, useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarDays, Gift, Gauge, ListChecks } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { BASELINE, CARDIO_DAYS, DAY_LABELS, DAY_ORDER, PROGRAM_DAYS, TARGET } from '../data/presets';
import { todayISO } from '../utils/date';
import {
  currentMA7,
  e1rmSeries,
  movingAverage7,
  programProgress,
  refeedUnlocked,
  waistSeries,
  weeklyHabits,
  weightEntries,
  weightProgressPct,
  weightSpeedSignal,
  type SpeedLevel,
} from '../utils/analytics';
import { Card, cx } from '../components/ui';
import type { Exercise } from '../types';

const AXIS = { stroke: '#52525b', fontSize: 11 };
const TOOLTIP = {
  contentStyle: { background: '#18181b', border: '1px solid #3f3f46', borderRadius: 12, fontSize: 12 },
  labelStyle: { color: '#a1a1aa' },
};
const shortDate = (d: string) => d.slice(5).replace('-', '/');

const SIGNAL_STYLE: Record<SpeedLevel, string> = {
  green: 'border-green-500/60 bg-green-500/10 text-green-300',
  orange: 'border-orange-500/60 bg-orange-500/10 text-orange-300',
  red: 'border-red-500/60 bg-red-500/10 text-red-300',
  neutral: 'border-zinc-700 bg-zinc-900 text-zinc-300',
  none: 'border-zinc-800 bg-zinc-900 text-zinc-500',
};
const DOT: Record<SpeedLevel, string> = {
  green: 'bg-green-500',
  orange: 'bg-orange-500',
  red: 'bg-red-500',
  neutral: 'bg-zinc-400',
  none: 'bg-zinc-700',
};

function Empty({ text }: { text: string }) {
  return <div className="flex h-40 items-center justify-center text-sm text-zinc-600">{text}</div>;
}

export default function AnalyticsTab() {
  const { data } = useStore();
  const today = todayISO();
  const prog = programProgress(today);

  const entries = useMemo(() => weightEntries(data.daily), [data.daily]);
  const weightSeries = useMemo(() => movingAverage7(entries), [entries]);
  const ma = currentMA7(entries);
  const signal = weightSpeedSignal(entries);
  const refeed = refeedUnlocked(entries);
  const habits = weeklyHabits(data.daily, today);
  const habitRows = [
    { label: '평일 유산소 15분 달성률', n: habits.cardio15m, goal: CARDIO_DAYS.length },
    { label: '공복 배큠', n: habits.vacuum, goal: 7 },
    { label: '크레아틴 5g', n: habits.creatine, goal: 7 },
    { label: '물 3L', n: habits.water3L, goal: 7 },
  ];
  const waist = useMemo(() => waistSeries(data.daily), [data.daily]);

  const mainExercises = useMemo(() => {
    const out: { day: string; ex: Exercise }[] = [];
    for (const d of DAY_ORDER) {
      const r = data.routines[d];
      for (const list of [r.exercises, r.altExercises ?? []]) {
        const m = list.find((e) => e.isMain);
        if (m) out.push({ day: DAY_LABELS[d], ex: m });
      }
    }
    return out;
  }, [data.routines]);
  const [selected, setSelected] = useState(0);
  const sel = mainExercises[Math.min(selected, mainExercises.length - 1)];
  const strength = useMemo(() => (sel ? e1rmSeries(data, sel.ex) : []), [data, sel]);

  const pct = weightProgressPct(ma, BASELINE.weight);

  return (
    <div className="space-y-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <h1 className="text-xl font-black">추이 & 분석</h1>

      <Card>
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-bold">
            <CalendarDays size={18} /> 150일 D-Day
          </h2>
          <span className="text-xs text-zinc-500">종료 {prog.endDate}</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="text-2xl font-black tabular-nums">{prog.started ? `Day ${prog.dayNumber}` : '시작 전'}</div>
            <div className="text-[11px] text-zinc-500">경과</div>
          </div>
          <div>
            <div className="text-2xl font-black tabular-nums text-green-400">D-{prog.remaining}</div>
            <div className="text-[11px] text-zinc-500">남은 일수</div>
          </div>
          <div>
            <div className="text-2xl font-black tabular-nums">{ma !== null ? ma.toFixed(1) : '—'}</div>
            <div className="text-[11px] text-zinc-500">7일 평균 kg</div>
          </div>
        </div>
        <div className="mt-3 space-y-2 text-xs">
          <div>
            <div className="mb-1 flex justify-between text-zinc-400">
              <span>기간</span>
              <span>
                {prog.dayNumber}/{PROGRAM_DAYS}일
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
              <div className="h-full bg-zinc-300" style={{ width: `${prog.pct}%` }} />
            </div>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-zinc-400">
              <span>
                체중 {BASELINE.weight} → 목표 {TARGET.weight}kg
              </span>
              <span>{pct.toFixed(0)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
              <div className="h-full bg-green-500" style={{ width: `${pct}%` }} />
            </div>
            {ma !== null && <div className="mt-1 text-right text-zinc-500">목표까지 {(ma - TARGET.weight).toFixed(1)}kg</div>}
          </div>
        </div>
      </Card>

      <div className={cx('rounded-2xl border p-4', SIGNAL_STYLE[signal.level])}>
        <div className="flex items-center gap-3">
          <Gauge size={20} />
          <span className={cx('h-3 w-3 rounded-full', DOT[signal.level])} />
          <div className="flex-1">
            <div className="text-xs opacity-70">감량 속도 신호등 (최근 7일 vs 직전 7일)</div>
            <div className="font-bold">{signal.label}</div>
          </div>
          {signal.delta !== null && (
            <div className="text-right text-lg font-black tabular-nums">
              {signal.delta > 0 ? '+' : ''}
              {signal.delta.toFixed(2)}
              <span className="text-xs font-normal">kg</span>
            </div>
          )}
        </div>
      </div>

      <div
        className={cx(
          'flex items-center gap-3 rounded-2xl border p-4',
          refeed.unlocked ? 'border-fuchsia-500/60 bg-fuchsia-500/10 text-fuchsia-200' : 'border-zinc-800 bg-zinc-900 text-zinc-500',
        )}
      >
        <Gift size={20} />
        <div className="flex-1">
          <div className="font-bold">{refeed.unlocked ? '저지방 탄수화물 리피드 1끼 해금' : '리피드 잠김'}</div>
          <div className="text-xs opacity-80">
            14일 이동평균 감소 {refeed.drop !== null ? `${refeed.drop.toFixed(2)}kg` : '—'} / 조건 1.0kg 이상
          </div>
        </div>
      </div>

      <Card>
        <h2 className="mb-3 flex items-center gap-2 font-bold">
          <ListChecks size={18} /> 이번 주 습관 요약
        </h2>
        <div className="space-y-2.5 text-xs">
          {habitRows.map((h) => (
            <div key={h.label}>
              <div className="mb-1 flex justify-between text-zinc-300">
                <span>{h.label}</span>
                <span className="font-semibold tabular-nums">
                  {h.n}/{h.goal}회
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full bg-green-500" style={{ width: `${(h.n / h.goal) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="mb-2 font-bold">공복 체중 & 7일 이동평균</h2>
        {weightSeries.length ? (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={weightSeries} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="#27272a" vertical={false} />
              <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} stroke="#3f3f46" minTickGap={24} />
              <YAxis domain={['dataMin - 0.5', 'dataMax + 0.5']} tick={AXIS} stroke="#3f3f46" tickFormatter={(v: number) => v.toFixed(1)} />
              <Tooltip {...TOOLTIP} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line name="공복 체중" dataKey="weight" stroke="#71717a" strokeDasharray="4 4" dot={false} strokeWidth={1.5} />
              <Line name="7일 평균" dataKey="ma7" stroke="#22c55e" dot={false} strokeWidth={2.5} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <Empty text="체중 기록이 없습니다" />
        )}
      </Card>

      <Card>
        <h2 className="mb-2 font-bold">주간 배꼽 둘레 (cm)</h2>
        {waist.length ? (
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={waist} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="#27272a" vertical={false} />
              <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} stroke="#3f3f46" />
              <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={AXIS} stroke="#3f3f46" />
              <Tooltip {...TOOLTIP} />
              <Line name="배꼽 둘레" dataKey="waist" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 3, fill: '#38bdf8' }} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <Empty text="일요일마다 배꼽 둘레를 기록하세요" />
        )}
      </Card>

      <Card>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="font-bold">메인 종목 추정 1RM</h2>
          <select
            value={selected}
            onChange={(e) => setSelected(Number(e.target.value))}
            className="min-h-[40px] max-w-[60%] rounded-lg border border-zinc-700 bg-zinc-950 px-2 text-xs"
          >
            {mainExercises.map((m, i) => (
              <option key={m.ex.id} value={i}>
                {m.day} · {m.ex.name}
              </option>
            ))}
          </select>
        </div>
        {strength.length ? (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={strength} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="#27272a" vertical={false} />
              <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} stroke="#3f3f46" />
              <YAxis domain={['dataMin - 2', 'dataMax + 2']} tick={AXIS} stroke="#3f3f46" tickFormatter={(v: number) => v.toFixed(0)} />
              <Tooltip {...TOOLTIP} formatter={(v: number) => [`${v} kg`, 'e1RM']} />
              <Line dataKey="e1rm" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3, fill: '#f59e0b' }} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <Empty text="이 종목의 기록이 없습니다" />
        )}
      </Card>
    </div>
  );
}
