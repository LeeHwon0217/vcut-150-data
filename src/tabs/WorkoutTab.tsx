import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, CloudUpload, HeartPulse, MessageSquareQuote, Moon } from 'lucide-react';
import type { DayKey, Exercise, SetLog, WorkoutLog } from '../types';
import { useStore } from '../store/AppStore';
import { CARDIO_DAYS, DAY_LABELS, DAY_ORDER } from '../data/presets';
import { activeExercises, emptyDaily, newWorkout, workoutKey } from '../utils/data';
import { dayKeyOf, isSunday, todayISO } from '../utils/date';
import { lastWorkoutNote, previousRecord, shouldProgress, strengthDropAlert, weightEntries } from '../utils/analytics';
import type { CardioTimer, RestTimer, WorkoutTimer } from '../hooks/useTimers';
import { TimerBar } from '../components/TimerBar';
import { CardioWidget } from '../components/CardioWidget';
import { DurationEditor } from '../components/DurationEditor';
import { DietSummary } from '../components/DietSummary';
import { ExerciseCard, buildSets } from '../components/ExerciseCard';
import { Card, DateNav, QuickNumber, cx } from '../components/ui';

interface Props {
  workoutTimer: WorkoutTimer;
  restTimer: RestTimer;
  cardioTimer: CardioTimer;
}

export function WorkoutTab({ workoutTimer, restTimer, cardioTimer }: Props) {
  const { data, update, updateDaily, push, sync } = useStore();
  const [date, setDate] = useState(todayISO());
  const [day, setDay] = useState<DayKey>(dayKeyOf(todayISO()));

  const changeDate = (d: string) => {
    setDate(d);
    setDay(dayKeyOf(d));
  };

  const key = workoutKey(date, day);
  const workout = data.workouts[key];
  const routine = data.routines[day];
  const altMode = workout?.altMode ?? false;
  const exercises = activeExercises(routine, altMode);
  const daily = data.daily[date] ?? emptyDaily(date);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => setNote(null), [key]);
  const noteValue = note ?? workout?.note ?? '';
  const prevNote = useMemo(() => lastWorkoutNote(data, day, date), [data, day, date]);
  const lastWeight = useMemo(() => {
    const e = weightEntries(data.daily);
    return e.length ? e[e.length - 1].weight : 80;
  }, [data.daily]);

  const mutate = (fn: (w: WorkoutLog) => void) =>
    update((draft) => {
      const w = draft.workouts[key] ?? newWorkout(date, day, altMode);
      fn(w);
      w.updatedAt = Date.now();
      draft.workouts[key] = w;
    });

  const ensureLog = (w: WorkoutLog, exercise: Exercise) => {
    const prev = previousRecord(data, exercise, date);
    const existing = w.exercises[exercise.id];
    const sets = buildSets(exercise, prev, existing?.sets);
    w.exercises[exercise.id] = { exerciseId: exercise.id, name: exercise.name, isMain: !!exercise.isMain, sets };
    return w.exercises[exercise.id];
  };

  const setChange = (exercise: Exercise, i: number, patch: Partial<SetLog>) =>
    mutate((w) => {
      const log = ensureLog(w, exercise);
      log.sets[i] = { ...log.sets[i], ...patch };
    });

  const toggleDone = (exercise: Exercise, i: number) => {
    const current = workout?.exercises[exercise.id]?.sets[i]?.done ?? false;
    mutate((w) => {
      const log = ensureLog(w, exercise);
      log.sets[i] = { ...log.sets[i], done: !current };
    });
    if (!current) {
      restTimer.start(exercise.restSec, `${exercise.name} ${i + 1}세트 후`);
      // 과거 기록을 고칠 때는 타이머를 켜지 않음
      if (!workoutTimer.running && date === todayISO()) workoutTimer.start();
    }
  };

  const copyPrev = (exercise: Exercise) => {
    const prev = previousRecord(data, exercise, date);
    if (!prev) return;
    mutate((w) => {
      const log = ensureLog(w, exercise);
      log.sets = log.sets.map((s, i) => {
        const p = prev.log.sets[i] ?? prev.log.sets[prev.log.sets.length - 1];
        return p ? { ...s, kg: p.kg, reps: p.reps, rir: p.rir } : s;
      });
    });
  };

  const changeMemo = (exercise: Exercise, memo: string) =>
    update((draft) => {
      const r = draft.routines[day];
      const list = altMode && r.altExercises?.length ? r.altExercises : r.exercises;
      const target = list.find((e) => e.id === exercise.id);
      if (target) target.memo = memo;
      draft.routinesUpdatedAt = Date.now();
    });

  // 타이머 값은 타이머를 시작한 날짜의 기록에만 쓴다 (과거 기록 덮어쓰기 방지)
  const timerSec = workoutTimer.date === date ? workoutTimer.elapsedSec : 0;
  const durationManual = !!workout?.durationManual;
  const durationSec = durationManual ? workout!.durationSec : timerSec || workout?.durationSec || 0;

  const finish = async () => {
    mutate((w) => {
      w.completed = true;
      if (!w.durationManual && timerSec > 0) w.durationSec = timerSec;
      w.note = noteValue.trim();
    });
    if (workoutTimer.date === date) {
      workoutTimer.pause();
      restTimer.skip();
    }
    // state 반영 후 push
    await new Promise((r) => setTimeout(r, 50));
    await push();
  };

  const totalSets = exercises.reduce((a, e) => a + e.sets, 0);
  const doneSets = exercises.reduce((a, e) => a + (workout?.exercises[e.id]?.sets.filter((s) => s.done).length ?? 0), 0);

  return (
    <div className="space-y-4">
      {day !== 'weekend' || workoutTimer.running || restTimer.active ? (
        <TimerBar workout={workoutTimer} rest={restTimer} />
      ) : (
        <div className="pt-[env(safe-area-inset-top)]" />
      )}

      <DateNav date={date} onChange={changeDate} />

      <div className="grid grid-cols-6 gap-1">
        {DAY_ORDER.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDay(d)}
            className={cx(
              'min-h-[44px] rounded-xl text-sm font-bold',
              d === day ? 'bg-zinc-100 text-zinc-950' : 'bg-zinc-900 text-zinc-400',
              d === dayKeyOf(date) && d !== day && 'ring-1 ring-green-500/60',
            )}
          >
            {DAY_LABELS[d]}
          </button>
        ))}
      </div>

      <div>
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-black">{altMode && routine.altTitle ? routine.altTitle : routine.title}</h1>
          {workout?.completed && (
            <span className="flex items-center gap-1 text-xs font-bold text-green-400">
              <CheckCircle2 size={14} /> 완료
            </span>
          )}
        </div>
        {day !== 'weekend' && (
          <div className="mt-1 text-xs text-zinc-500">
            세트 진행 {doneSets}/{totalSets}
          </div>
        )}
      </div>

      {routine.altExercises?.length ? (
        <button
          type="button"
          onClick={() => mutate((w) => void (w.altMode = !altMode))}
          className={cx(
            'flex min-h-[52px] w-full items-center justify-between rounded-2xl border px-4 font-semibold',
            altMode ? 'border-orange-500 bg-orange-500/15 text-orange-200' : 'border-zinc-800 bg-zinc-900 text-zinc-300',
          )}
        >
          <span className="flex items-center gap-2">
            <HeartPulse size={18} /> 가슴 근육통 대체 모드
          </span>
          <span className={cx('relative h-7 w-12 rounded-full transition', altMode ? 'bg-orange-500' : 'bg-zinc-700')}>
            <span className={cx('absolute top-1 h-5 w-5 rounded-full bg-white transition-all', altMode ? 'left-6' : 'left-1')} />
          </span>
        </button>
      ) : null}

      {day !== 'weekend' && prevNote && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <div className="flex gap-2 text-sm text-amber-100">
            <MessageSquareQuote size={18} className="shrink-0 text-amber-400" />
            <div>
              <div className="text-[11px] font-semibold text-amber-400">지난주 나의 한 줄</div>
              {prevNote}
            </div>
          </div>
        </Card>
      )}

      {day === 'weekend' ? (
        <>
          <Card className="flex items-center gap-3">
            <Moon size={22} className="shrink-0 text-sky-300" />
            <p className="text-sm text-zinc-300">이번 주 운동은 끝났습니다. 푹 쉬고 아침 공복 수치만 기록하세요.</p>
          </Card>
          <div className="grid gap-3">
            <QuickNumber
              label="공복 체중"
              value={daily.weight}
              fallback={lastWeight}
              step={0.1}
              unit="kg"
              highlight
              onChange={(v) => updateDaily(date, (d) => void (d.weight = v))}
            />
            <QuickNumber
              label="배꼽 둘레"
              hint={isSunday(date) ? '일요일 측정일!' : '(일요일 측정)'}
              value={daily.waist}
              fallback={90}
              step={0.5}
              unit="cm"
              highlight={isSunday(date)}
              onChange={(v) => updateDaily(date, (d) => void (d.waist = v))}
            />
          </div>
          <DietSummary date={date} diet={daily.diet} />
        </>
      ) : (
        exercises.map((exercise, index) => {
          const prev = previousRecord(data, exercise, date);
          const sets = buildSets(exercise, prev, workout?.exercises[exercise.id]?.sets);
          return (
            <ExerciseCard
              key={`${key}-${exercise.id}`}
              exercise={exercise}
              sets={sets}
              prev={prev}
              progress={shouldProgress(prev, exercise)}
              superset={exercises.length > 2 && index >= exercises.length - 2}
              dropAlert={strengthDropAlert(data, exercise, date)}
              onSetChange={(i, patch) => setChange(exercise, i, patch)}
              onToggleDone={(i) => toggleDone(exercise, i)}
              onCopyPrev={() => copyPrev(exercise)}
              onMemoChange={(m) => changeMemo(exercise, m)}
            />
          );
        })
      )}

      {CARDIO_DAYS.includes(day) && (
        <CardioWidget
          timer={cardioTimer}
          done={!!daily.habits.cardio15m}
          onToggle={() => updateDaily(date, (d) => void (d.habits.cardio15m = !d.habits.cardio15m))}
        />
      )}

      {day !== 'weekend' && (
        <>
          <Card>
            <label className="mb-2 block text-sm font-bold">다음 주 나에게 남기는 한 줄</label>
            <input
              key={key}
              value={noteValue}
              onChange={(e) => setNote(e.target.value)}
              onBlur={() => {
                if (note !== null) mutate((w) => void (w.note = note.trim()));
              }}
              placeholder="예: 랫풀 4세트째 그립 풀림 → 스트랩 1세트부터"
              className="min-h-[48px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-sm outline-none focus:border-green-500"
            />
          </Card>

          <DurationEditor
            key={`duration-${key}`}
            minutes={Math.round(durationSec / 60)}
            manual={durationManual}
            onUseTimer={
              timerSec > 0
                ? () =>
                    mutate((w) => {
                      w.durationManual = false;
                      w.durationSec = timerSec;
                    })
                : undefined
            }
            onChange={(min) =>
              mutate((w) => {
                w.durationSec = min * 60;
                w.durationManual = true;
              })
            }
          />

          <button
            type="button"
            onClick={finish}
            disabled={sync.status === 'syncing'}
            className="flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl bg-green-500 text-lg font-black text-zinc-950 shadow-lg shadow-green-500/20 active:scale-[0.98] disabled:opacity-60"
          >
            <CloudUpload size={22} />
            {sync.status === 'syncing' ? '저장 중…' : workout?.completed ? '수정 내용 GitHub 저장' : '운동 완료 & GitHub 저장'}
          </button>
        </>
      )}
    </div>
  );
}
