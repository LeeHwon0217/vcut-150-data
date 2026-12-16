import { Check } from 'lucide-react';
import type { DietLog } from '../types';
import { NUTRITION_GOAL } from '../data/presets';
import { isWeekend } from '../utils/date';
import { Card, cx } from './ui';

/** 주말 휴식 뷰용 읽기 전용 식단 요약 (체크는 식단 탭에서) */
export function DietSummary({ date, diet }: { date: string; diet: DietLog }) {
  const weekend = isWeekend(date);
  const meals = [
    { label: '아침', text: `닭가슴살 100g${diet.eggsToDinner ? '' : ' + 구운란 3개'}`, done: diet.breakfast },
    { label: '점심', text: '흰쌀밥 210g + 닭가슴살 100g + 보조단백질', done: diet.lunch },
    { label: '16:00', text: '무가당 두유 190ml', done: diet.snack },
    ...(weekend ? [] : [{ label: '18:20', text: '냉동 백설기/절편 90~100g', done: diet.preWorkout }]),
    {
      label: '저녁',
      text: `즉석 흰쌀밥 130g + ${diet.beefSwap ? '우둔살' : '닭가슴살'} 100g + 두부 150g${diet.eggsToDinner ? ' + 구운란 3개' : ''}`,
      done: diet.dinner,
    },
  ];
  return (
    <Card>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">{weekend ? '주말 식단 요약' : '식단 요약'}</h2>
        <span className="text-xs font-semibold tabular-nums text-zinc-400">
          {meals.filter((m) => m.done).length}/{meals.length} 완료
        </span>
      </div>
      <p className="mt-1 text-xs text-green-300">{weekend ? NUTRITION_GOAL.weekend : NUTRITION_GOAL.weekday}</p>
      <ul className="mt-3 space-y-2 text-sm">
        {meals.map((m) => (
          <li key={m.label} className="flex gap-2">
            <span className="w-11 shrink-0 text-xs leading-5 text-zinc-500">{m.label}</span>
            <span className={cx('flex-1', m.done ? 'text-zinc-500' : 'text-zinc-200')}>{m.text}</span>
            {m.done && <Check size={16} className="mt-0.5 shrink-0 text-green-400" aria-label="완료" />}
          </li>
        ))}
      </ul>
    </Card>
  );
}
