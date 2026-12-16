import { useMemo, useState } from 'react';
import { Fish, Utensils } from 'lucide-react';
import type { DietLog, HabitLog, LunchProtein } from '../types';
import { useStore } from '../store/AppStore';
import { CARDIO_DAYS, NUTRITION_GOAL, TUNA_WEEKLY_LIMIT } from '../data/presets';
import { emptyDaily } from '../utils/data';
import { dayKeyOf, isSunday, isWeekend, todayISO } from '../utils/date';
import { weeklyTunaCount, weightEntries } from '../utils/analytics';
import { VacuumWidget } from '../components/VacuumWidget';
import type { VacuumTimer } from '../hooks/useTimers';
import { BigToggle, Card, DateNav, QuickNumber, cx } from '../components/ui';

const PROTEIN_OPTIONS: { value: LunchProtein; label: string }[] = [
  { value: 'tuna', label: '참치캔 100g' },
  { value: 'tofu', label: '일반 두부 150g' },
  { value: 'egg', label: '구운란 2~3개' },
];

const HABITS: { key: keyof HabitLog; label: string }[] = [
  { key: 'vacuum', label: '공복 배큠' },
  { key: 'creatine', label: '크레아틴 5g' },
  { key: 'water3L', label: '물 3L' },
  { key: 'cardio15m', label: '유산소 15분' },
];

function MealRow({
  done,
  onToggle,
  time,
  title,
  desc,
  children,
}: {
  done: boolean;
  onToggle: () => void;
  time: string;
  title: string;
  desc: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cx('rounded-xl border p-3', done ? 'border-green-600/50 bg-green-500/5' : 'border-zinc-800 bg-zinc-950/40')}>
      <button type="button" onClick={onToggle} className="flex min-h-[44px] w-full items-center gap-3 text-left">
        <span
          className={cx(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 text-lg font-black',
            done ? 'border-green-500 bg-green-500 text-zinc-950' : 'border-zinc-600 text-transparent',
          )}
        >
          ✓
        </span>
        <span className="flex-1">
          <span className="block text-sm font-bold">
            <span className="mr-1 text-xs font-semibold text-zinc-500">{time}</span>
            {title}
          </span>
          <span className="block text-xs text-zinc-400">{desc}</span>
        </span>
      </button>
      {children && <div className="mt-2 pl-11">{children}</div>}
    </div>
  );
}

export function DietTab({ vacuumTimer }: { vacuumTimer: VacuumTimer }) {
  const { data, updateDaily } = useStore();
  const [date, setDate] = useState(todayISO());
  const daily = data.daily[date] ?? emptyDaily(date);
  const diet = daily.diet;
  const tuna = weeklyTunaCount(data.daily, date);
  const lastWeight = useMemo(() => {
    const e = weightEntries(data.daily).filter((x) => x.date <= date);
    return e.length ? e[e.length - 1].weight : 80;
  }, [data.daily, date]);

  const setDiet = (patch: Partial<DietLog>) => updateDaily(date, (d) => void (d.diet = { ...d.diet, ...patch }));
  const toggle = (k: keyof DietLog) => setDiet({ [k]: !diet[k] } as Partial<DietLog>);
  const sunday = isSunday(date);
  const weekend = isWeekend(date);
  // 유산소는 월·화·목·금만. 요일을 바꿔 이미 체크한 날은 해제할 수 있게 표시
  const habits = HABITS.filter((h) => h.key !== 'cardio15m' || CARDIO_DAYS.includes(dayKeyOf(date)) || daily.habits.cardio15m);

  return (
    <div className="space-y-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <DateNav date={date} onChange={setDate} />

      <VacuumWidget timer={vacuumTimer} doneToday={data.daily[todayISO()]?.habits.vacuum ?? false} />

      <Card>
        <h2 className="mb-3 font-bold">오늘의 수치</h2>
        <div className="grid gap-3">
          <QuickNumber
            label="공복 체중"
            value={daily.weight}
            fallback={lastWeight}
            step={0.1}
            unit="kg"
            onChange={(v) => updateDaily(date, (d) => void (d.weight = v))}
          />
          <QuickNumber
            label="수면 시간"
            value={daily.sleep}
            fallback={7}
            step={0.5}
            unit="h"
            onChange={(v) => updateDaily(date, (d) => void (d.sleep = v))}
          />
          <QuickNumber
            label="배꼽 둘레"
            hint={sunday ? '일요일 측정일!' : '(일요일 측정)'}
            highlight={sunday}
            value={daily.waist}
            fallback={90}
            step={0.5}
            unit="cm"
            onChange={(v) => updateDaily(date, (d) => void (d.waist = v))}
          />
        </div>
      </Card>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-bold">
            <Utensils size={18} /> 확정 식단 {weekend ? 4 : 5}타임
          </h2>
          <span
            className={cx(
              'flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold',
              tuna > TUNA_WEEKLY_LIMIT ? 'bg-red-500/20 text-red-400' : tuna === TUNA_WEEKLY_LIMIT ? 'bg-orange-500/20 text-orange-300' : 'bg-zinc-800 text-zinc-300',
            )}
          >
            <Fish size={12} /> 이번 주 참치: {tuna}/{TUNA_WEEKLY_LIMIT}회
          </span>
        </div>

        <p className="mb-3 rounded-lg border border-green-500/40 bg-green-500/10 px-3 py-2 text-xs font-semibold text-green-300">
          {weekend ? NUTRITION_GOAL.weekend : NUTRITION_GOAL.weekday}
        </p>

        <div className="space-y-2">
          <MealRow
            done={diet.breakfast}
            onToggle={() => toggle('breakfast')}
            time="아침 · 집"
            title="닭가슴살 100g"
            desc={diet.eggsToDinner ? '+ 구운란 3개는 저녁으로 이동' : '+ 구운란 3개'}
          >
            <BigToggle on={diet.eggsToDinner} onClick={() => toggle('eggsToDinner')} className="w-full text-xs">
              구운란 저녁으로 이동
            </BigToggle>
          </MealRow>

          <MealRow
            done={diet.lunch}
            onToggle={() => toggle('lunch')}
            time="점심 · 회사"
            title="흰쌀밥 210g + 닭가슴살 100g"
            desc="방울토마토/김치 + 보조단백질 1택"
          >
            <div className="grid grid-cols-3 gap-1">
              {PROTEIN_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setDiet({ lunchProtein: diet.lunchProtein === o.value ? null : o.value })}
                  className={cx(
                    'min-h-[44px] rounded-lg px-1 text-xs font-bold',
                    diet.lunchProtein === o.value
                      ? o.value === 'tuna' && tuna > TUNA_WEEKLY_LIMIT
                        ? 'bg-red-500 text-zinc-950'
                        : 'bg-sky-500 text-zinc-950'
                      : 'bg-zinc-800 text-zinc-300',
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
            {tuna > TUNA_WEEKLY_LIMIT && <p className="mt-1 text-xs text-red-400">⚠ 주간 참치 3회 초과 — 수은 관리를 위해 두부/계란으로 교체하세요</p>}
          </MealRow>

          <MealRow done={diet.snack} onToggle={() => toggle('snack')} time="16:00 · 회사" title="무가당 두유 190ml" desc="1팩" />

          {!weekend && (
            <MealRow done={diet.preWorkout} onToggle={() => toggle('preWorkout')} time="18:20 · 운동 전" title="냉동 백설기/절편" desc="90~100g" />
          )}

          <MealRow
            done={diet.dinner}
            onToggle={() => toggle('dinner')}
            time="20:15 · 집"
            title={`즉석 흰쌀밥 130g (작은 공기) + ${diet.beefSwap ? '우둔살' : '닭가슴살'} 100g`}
            desc={`일반 두부 150g + 냉동 브로콜리/김치${diet.eggsToDinner ? ' + 구운란 3개' : ''}`}
          >
            <BigToggle on={diet.beefSwap} onClick={() => toggle('beefSwap')} className="w-full text-xs">
              우둔살로 교체
            </BigToggle>
          </MealRow>
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 font-bold">필수 습관</h2>
        <div className="grid grid-cols-2 gap-2">
          {habits.map((h) => (
            <BigToggle
              key={h.key}
              on={!!daily.habits[h.key]}
              onClick={() => updateDaily(date, (d) => void (d.habits[h.key] = !d.habits[h.key]))}
              className="min-h-[72px] text-base"
            >
              {daily.habits[h.key] ? '✓ ' : ''}
              {h.label}
            </BigToggle>
          ))}
        </div>
      </Card>
    </div>
  );
}
