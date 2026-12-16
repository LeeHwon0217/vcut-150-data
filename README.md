<!-- CHARTS:START (자동 생성 — 이 구간은 직접 수정하지 마세요) -->
# V-CUT 150 운동 기록

- **마지막 갱신:** 2026-12-17 08:21 KST
- **누적 운동 세션:** 1회
- **총 완료 세트:** 13세트

## 메인 종목

![메인 종목 최고 중량과 추정 1RM 추이](./charts/main_lifts.png)

## 종목별 진행

![종목별 완료 세트와 최고 중량 추이](./charts/exercise_progress.png)

## 신체 변화

_공복 체중을 기록하면 그래프가 표시됩니다._

## 종목별 최신 기록

| 요일 | 종목 | 최근 기록일 | 완료 세트 | 최고 중량 / 총 횟수 | 최신 세트 상세 |
|:---:|---|:---:|:---:|---|---|
| 수 | **스미스(핵) 스쿼트** | 2026-12-16 | 4 | 40kg (첫 기록) | 0kg×12, 20kg×12, 40kg×12, 40kg×12 |
| 수 | 레그 프레스 | 2026-12-16 | 3 | 20kg (첫 기록) | 0kg×15, 20kg×13, 20kg×12 |
| 수 | 덤벨/바벨 루마니안 데드리프트 | 2026-12-16 | 3 | 20kg (첫 기록) | 0kg×15, 20kg×9, 20kg×6 |
| 수 | 행잉 니레이즈 | 2026-12-16 | 3 | 36회 (첫 기록) | 13회, 13회, 10회 |

<!-- CHARTS:END -->

# V-CUT 150

150일 역삼각형 컷팅용 개인 PWA. Local-First (localStorage) + GitHub Contents API JSON 동기화.

## 개발
```bash
npm install
npm run dev        # 개발 서버
npm run build      # tsc --noEmit + vite build → dist/
npm run preview    # 빌드 결과 미리보기
```

## GitHub Pages 배포
1. 이 프로젝트를 GitHub 리포에 push (`main` 브랜치).
2. 리포 **Settings → Pages → Build and deployment → Source: GitHub Actions** 선택.
3. `main`에 push하면 `.github/workflows/deploy.yml`이 자동 빌드·배포 (`data/**` 변경은 배포 제외).
4. `base`는 기본 `./`라서 리포 이름과 무관하게 동작. 절대 경로가 필요하면 워크플로의 `VITE_BASE_PATH`에 `/<repo>/` 지정.
5. 안드로이드 Chrome에서 배포 URL 열기 → 메뉴 → **홈 화면에 추가**.

> 비공개(Private) 리포에서 Pages를 쓰려면 GitHub Pro 이상이 필요하며, 배포된 사이트 자체는 공개 URL입니다 (데이터 JSON은 빌드에 포함되지 않음).

## 데이터 동기화 설정 (앱 → 설정 탭)
- Fine-grained PAT: 대상 리포 1개만 선택, **Repository permissions → Contents: Read and write**.
- Owner / Repo / File Path(기본 `data/vcut-log.json`) / PAT 입력 → 설정 저장. 토큰은 해당 기기 localStorage에만 저장됨.
- Push 시 원격 파일을 먼저 읽어 레코드 단위(updatedAt)로 병합 후 커밋 (`log: YYYY-MM-DD workout & diet sync`).
