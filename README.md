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
