import type { Baseline, DayKey, Exercise, Routine, Target } from '../types';

export const START_DATE = '2026-12-16';
export const PROGRAM_DAYS = 150;

export const BASELINE: Baseline = { height: 176, weight: 80.0, smm: 33.1, bfm: 21.4, pbf: 26.7 };
export const TARGET: Target = { weight: 69.5, pbf: 14.5 };

/** 웨이트 컷 → 유산소 전환 */
export const WEIGHT_CUT_SEC = 45 * 60;
export const WORKOUT_LIMIT_SEC = 60 * 60;
export const WORKOUT_WARN_SEC = 55 * 60;
/** 끄는 걸 잊었을 때를 대비한 자동 일시정지 상한 */
export const WORKOUT_AUTO_PAUSE_SEC = 90 * 60;

export const DAY_LABELS: Record<DayKey, string> = {
  mon: '월',
  tue: '화',
  wed: '수',
  thu: '목',
  fri: '금',
  weekend: '주말',
};

export const DAY_ORDER: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'weekend'];

const ex = (
  id: string,
  name: string,
  sets: number,
  repRange: [number, number],
  restSec: number,
  memo = '',
  isMain = false,
): Exercise => ({ id, name, sets, repRange, restSec, memo, ...(isMain ? { isMain: true } : {}) });

export const DEFAULT_ROUTINES: Record<DayKey, Routine> = {
  mon: {
    day: 'mon',
    title: '등 A (넓이) + 이두',
    exercises: [
      ex('mon-1', '와이드 랫풀다운', 4, [10, 12], 90, '패드 3칸 / 2세트부터 스트랩 / 어깨 하강 먼저', true),
      ex('mon-2', '어시스트 풀업 / 맥그립 랫풀다운', 3, [10, 12], 90, '본세트 스트랩 착용'),
      ex('mon-3', '케이블 암풀다운', 3, [12, 15], 45, '로프, 도르래 최상단'),
      ex('mon-4', '인클라인 덤벨 컬', 3, [10, 12], 45, '벤치 45도'),
    ],
  },
  tue: {
    day: 'tue',
    title: '윗가슴 + 측면 어깨',
    exercises: [
      ex('tue-1', '인클라인 덤벨(머신) 프레스', 4, [8, 12], 90, '윗가슴 타겟', true),
      ex('tue-2', '머신 체스트 프레스', 3, [10, 12], 90),
      ex('tue-3', '펙덱 플라이', 3, [12, 15], 45),
      ex('tue-4', '덤벨 사이드 레터럴 레이즈', 4, [15, 20], 45, '반동 최소화, 고반복'),
    ],
  },
  wed: {
    day: 'wed',
    title: '하체 + 후면 사슬·코어',
    exercises: [
      ex('wed-1', '스미스(핵) 스쿼트', 4, [8, 10], 90, '상체 회복 버퍼 + 대사량 유지', true),
      ex('wed-2', '레그 프레스', 3, [12, 12], 90),
      ex('wed-3', '덤벨/바벨 루마니안 데드리프트', 3, [10, 10], 90, '본세트 스트랩 착용 / 후면 사슬·기립근'),
      ex('wed-4', '행잉 니레이즈', 3, [12, 12], 45),
    ],
    altTitle: '하체 (가슴 근육통 대체 모드)',
    altExercises: [
      ex('wed-alt-1', '핵스쿼트', 4, [8, 10], 90, '가슴 스트레칭 최소화', true),
      ex('wed-alt-2', '레그 프레스', 3, [12, 12], 90),
      ex('wed-alt-3', '라잉/시티드 레그 컬', 3, [12, 15], 45),
      ex('wed-alt-4', '맨몸 백익스텐션', 2, [15, 15], 45),
      ex('wed-alt-5', '크런치 / 레그레이즈 머신', 3, [15, 15], 45),
    ],
  },
  thu: {
    day: 'thu',
    title: '등 B (두께) + 후면 어깨·이두',
    exercises: [
      ex('thu-1', '시티드 케이블 로우', 4, [10, 12], 90, '본세트 스트랩 착용 / 월요일 등과 72시간 간격', true),
      ex('thu-2', '체스트 서포트 티바/머신 로우', 3, [10, 12], 90, '본세트 스트랩 착용'),
      ex('thu-3', '리어 델트 플라이 머신', 3, [15, 15], 45),
      ex('thu-4', '해머 컬', 3, [10, 12], 45),
    ],
  },
  fri: {
    day: 'fri',
    title: '어깨 집중 + 삼두·기립근',
    exercises: [
      ex('fri-1', '머신/덤벨 숄더 프레스', 4, [8, 12], 90, '화요일 가슴·어깨와 72시간 간격', true),
      ex('fri-2', '케이블 사이드 레터럴 레이즈', 4, [15, 15], 60),
      ex('fri-3', '케이블 트라이셉스 푸시다운', 3, [12, 12], 45),
      ex('fri-4', '오버헤드 케이블 익스텐션', 3, [12, 12], 45),
      ex('fri-5', '맨몸 백익스텐션', 2, [15, 15], 45, '주간 후면 사슬 마무리'),
    ],
  },
  weekend: {
    day: 'weekend',
    title: '주말 완전 휴식 & 회복 (운동 OFF)',
    exercises: [],
  },
};

/** 저장된 루틴의 프리셋 버전. v2: 보조 종목 휴식 45초, 주말 운동 OFF / v3: wed-3 휴식 90초 + 스트랩 메모 */
export const ROUTINES_VERSION = 3;

export const CARDIO_SEC = 15 * 60;
export const CARDIO_GUIDE = '천국의 계단 또는 경사 12~15% · 속도 4.5~5.0 km/h';
/** 마무리 유산소를 하는 요일 (수요일 하체 날 제외) */
export const CARDIO_DAYS: DayKey[] = ['mon', 'tue', 'thu', 'fri'];

export const NUTRITION_GOAL = {
  weekday: '평일 목표: 약 1,680 kcal · 단백질 140g',
  weekend: '주말 목표: 약 1,480 kcal · 단백질 135~140g (백설기 OFF)',
};
export const TUNA_WEEKLY_LIMIT = 3;

export const VACUUM_HOLD_SEC = 20;
export const VACUUM_REST_SEC = 10;
export const VACUUM_ROUNDS = 4;

export const REST_VIBRATION = [200, 100, 200];
