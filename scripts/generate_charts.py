"""운동 기록 JSON → charts/*.png + README.md 자동 생성.

원본 JSON은 읽기만 한다 (PWA 앱의 GitHub sha 충돌 방지).
사용법: python scripts/generate_charts.py [--data 경로] [--out 출력 폴더]
"""

from __future__ import annotations

import argparse
import json
import math
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.dates as mdates  # noqa: E402
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib import font_manager  # noqa: E402
from matplotlib.lines import Line2D  # noqa: E402
from matplotlib.patches import Patch  # noqa: E402
from matplotlib.ticker import MaxNLocator  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
KST = timezone(timedelta(hours=9))

BASELINE_WEIGHT = 80.0
TARGET_WEIGHT = 69.5
DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "weekend"]
DAY_LABELS = {"mon": "월", "tue": "화", "wed": "수", "thu": "목", "fri": "금", "weekend": "주말"}

BG, CARD, GRID, TEXT, MUTED = "#0d1117", "#161b22", "#30363d", "#e6edf3", "#8b949e"
# 어두운 배경에서 색각 이상 구분이 검증된 순서. 종목별로 고정 사용
SERIES = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23"]
BAR = "#3d444d"

README_START = "<!-- CHARTS:START (자동 생성 — 이 구간은 직접 수정하지 마세요) -->"
README_END = "<!-- CHARTS:END -->"


# ───────────── 공통 ─────────────


def setup_style() -> None:
    candidates = [
        ["/usr/share/fonts/truetype/nanum/NanumGothic.ttf", "/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf"],
        ["C:/Windows/Fonts/malgun.ttf", "C:/Windows/Fonts/malgunbd.ttf"],
        ["/System/Library/Fonts/AppleSDGothicNeo.ttc"],
    ]
    family = None
    for paths in candidates:
        found = [p for p in paths if Path(p).exists()]
        if found:
            for p in found:
                font_manager.fontManager.addfont(p)
            family = font_manager.FontProperties(fname=found[0]).get_name()
            break
    if family is None:
        print("경고: 한글 폰트를 찾지 못해 글자가 깨질 수 있습니다.")
    plt.rcParams.update(
        {
            "font.family": [family, "DejaVu Sans"] if family else ["DejaVu Sans"],
            "axes.unicode_minus": False,
            "figure.facecolor": BG,
            "savefig.facecolor": BG,
            "axes.facecolor": CARD,
            "axes.edgecolor": GRID,
            "axes.labelcolor": MUTED,
            "axes.titlecolor": TEXT,
            "axes.titleweight": "bold",
            "text.color": TEXT,
            "xtick.color": MUTED,
            "ytick.color": MUTED,
            "grid.color": GRID,
            "grid.linewidth": 0.8,
            "axes.axisbelow": True,
            "legend.frameon": False,
            "legend.labelcolor": TEXT,
        }
    )


def num(v) -> float | None:
    """숫자로 읽을 수 없거나 NaN이면 None."""
    if isinstance(v, bool):
        return None
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return f if math.isfinite(f) else None


def fmt(v: float) -> str:
    return f"{v:.1f}".rstrip("0").rstrip(".")


def parse_date(s) -> date | None:
    try:
        return date.fromisoformat(str(s)[:10])
    except ValueError:
        return None


def as_dict(v) -> dict:
    return v if isinstance(v, dict) else {}


def as_list(v) -> list:
    return v if isinstance(v, list) else []


def find_data_file() -> Path:
    default = ROOT / "data" / "vcut-log.json"
    if default.exists():
        return default
    found = sorted([*ROOT.glob("data/*.json"), *ROOT.glob("vcut-log*.json")])
    if not found:
        raise SystemExit("기록 JSON을 찾을 수 없습니다 (data/vcut-log.json)")
    return found[-1]


# ───────────── 데이터 정리 ─────────────


class Session:
    """한 종목의 하루 기록 (완료 세트만)."""

    def __init__(self, day: date):
        self.date = day
        self.sets: list[tuple[float, int]] = []  # (kg, reps)

    @property
    def count(self) -> int:
        return len(self.sets)

    @property
    def max_kg(self) -> float:
        return max(kg for kg, _ in self.sets)

    @property
    def total_reps(self) -> int:
        return sum(r for _, r in self.sets)

    @property
    def e1rm(self) -> float:
        return max((kg * (1 + r / 30) for kg, r in self.sets if kg > 0 and r > 0), default=0.0)


class Exercise:
    def __init__(self, ex_id: str, name: str, day: str, is_main: bool):
        self.id, self.name, self.day, self.is_main = ex_id, name, day, is_main
        self.sessions: list[Session] = []

    @property
    def bodyweight(self) -> bool:
        return all(kg == 0 for s in self.sessions for kg, _ in s.sets)

    def value(self, s: Session) -> float:
        return s.total_reps if self.bodyweight else s.max_kg


def load_exercises(data: dict) -> tuple[list[Exercise], int]:
    """완료 세트가 있는 종목 목록(루틴 순서)과 운동 세션 수."""
    meta: dict[str, tuple[int, str, str, bool]] = {}
    routines = as_dict(data.get("routines"))
    for day in DAY_ORDER:
        routine = as_dict(routines.get(day))
        for e in [*as_list(routine.get("exercises")), *as_list(routine.get("altExercises"))]:
            if isinstance(e, dict) and e.get("id"):
                meta[e["id"]] = (len(meta), str(e.get("name") or e["id"]), day, bool(e.get("isMain")))

    exercises: dict[str, Exercise] = {}
    by_date: dict[tuple[str, date], Session] = {}
    session_count = 0
    for w in as_dict(data.get("workouts")).values():
        w = as_dict(w)
        day = parse_date(w.get("date"))
        if day is None:
            continue
        has_done = False
        for ex_id, log in as_dict(w.get("exercises")).items():
            log = as_dict(log)
            done = [
                (num(s.get("kg")) or 0.0, int(num(s.get("reps")) or 0))
                for s in as_list(log.get("sets"))
                if isinstance(s, dict) and s.get("done") is True
            ]
            if not done:
                continue
            has_done = True
            if ex_id not in exercises:
                _, name, ex_day, main = meta.get(
                    ex_id, (0, str(log.get("name") or ex_id), str(w.get("day") or ""), False)
                )
                exercises[ex_id] = Exercise(ex_id, name, ex_day, main)
            ex = exercises[ex_id]
            ex.is_main = ex.is_main or bool(log.get("isMain"))
            key = (ex_id, day)
            if key not in by_date:
                by_date[key] = Session(day)
                ex.sessions.append(by_date[key])
            by_date[key].sets.extend(done)
        # 완료 세트가 없는 빈 기록은 세션으로 세지 않음
        session_count += has_done

    for ex in exercises.values():
        ex.sessions.sort(key=lambda s: s.date)
    ordered = sorted(
        exercises.values(),
        key=lambda e: (
            meta[e.id][0] if e.id in meta else len(meta) + (DAY_ORDER.index(e.day) if e.day in DAY_ORDER else 9),
            e.id,
        ),
    )
    return ordered, session_count


def load_daily(data: dict, field: str) -> list[tuple[date, float]]:
    out = []
    for k, d in as_dict(data.get("daily")).items():
        day = parse_date(as_dict(d).get("date") or k)
        v = num(as_dict(d).get(field))
        if day and v is not None and v > 0:
            out.append((day, v))
    return sorted(out)


def moving_average(points: list[tuple[date, float]]) -> list[tuple[date, float]]:
    """각 기록일 기준 최근 7일(달력) 평균 — 앱의 계산과 동일."""
    out = []
    for day, _ in points:
        window = [v for d, v in points if day - timedelta(days=6) <= d <= day]
        out.append((day, sum(window) / len(window)))
    return out


# ───────────── 차트 ─────────────


def save(fig, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=150)
    plt.close(fig)


def style_axis(ax) -> None:
    ax.grid(axis="y")
    ax.tick_params(length=0, labelsize=9)
    for side in ("top", "right", "left"):
        ax.spines[side].set_visible(False)


def date_axis(ax, days: list[date]) -> None:
    """날짜가 적을 때도 눈금이 겹치거나 시간 단위로 쪼개지지 않게 한다."""
    uniq = sorted(set(days))
    pad = max(1.0, (uniq[-1] - uniq[0]).days * 0.06)
    ax.set_xlim(mdates.date2num(uniq[0]) - pad, mdates.date2num(uniq[-1]) + pad * (1.6 if len(uniq) > 1 else 1))
    if len(uniq) <= 6:
        ax.set_xticks([mdates.date2num(d) for d in uniq])
    else:
        ax.xaxis.set_major_locator(mdates.AutoDateLocator(minticks=3, maxticks=7))
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%m/%d"))


def pad_y(ax, values: list[float], min_span: float = 2.0) -> None:
    lo, hi = min(values), max(values)
    pad = max((hi - lo) * 0.2, min_span)
    ax.set_ylim(max(0, lo - pad), hi + pad)
    ax.yaxis.set_major_locator(MaxNLocator(nbins=6))


def empty_message(ax, text: str) -> None:
    ax.set_xticks([])
    ax.set_yticks([])
    for s in ax.spines.values():
        s.set_visible(False)
    ax.text(0.5, 0.5, text, transform=ax.transAxes, ha="center", va="center", color=MUTED, fontsize=12)


def line(ax, xs, ys, color, **kw) -> None:
    ax.plot(xs, ys, color=color, lw=2, marker="o", ms=7, mec=CARD, mew=1.5, solid_capstyle="round", **kw)


def end_label(ax, x, y, text: str, below: bool = False) -> None:
    ax.annotate(
        text, (x, y), xytext=(0, -17 if below else 9), textcoords="offset points", ha="center", fontsize=9, color=TEXT, fontweight="bold"
    )


def chart_main_lifts(exercises: list[Exercise], path: Path) -> None:
    mains = [e for e in exercises if e.is_main and not e.bodyweight]
    fig, axes = plt.subplots(1, 2, figsize=(12, 5.2))
    panels = [("최고 중량 (kg)", lambda s: s.max_kg), ("추정 1RM (kg)", lambda s: s.e1rm)]
    for ax, (title, value) in zip(axes, panels):
        ax.set_title(title, loc="left", fontsize=13, pad=12)
        if not mains:
            empty_message(ax, "메인 종목 기록이 쌓이면 표시됩니다")
            continue
        style_axis(ax)
        all_days, all_values, ends = [], [], []
        for i, ex in enumerate(mains):
            points = [(s.date, value(s)) for s in ex.sessions if s.max_kg > 0]
            days, values = zip(*points)
            # 색은 6개까지, 그 이상은 선 모양으로도 구분
            line(ax, days, values, SERIES[i % len(SERIES)], ls="-" if i < len(SERIES) else "--")
            all_days += days
            all_values += values
            ends.append((days[-1], values[-1]))
        date_axis(ax, all_days)
        pad_y(ax, all_values, 5.0)
        # 끝값 라벨은 서로 겹치지 않는 것만 표시
        (x0, x1), (y0, y1) = ax.get_xlim(), ax.get_ylim()
        placed: list[tuple[float, float]] = []
        for day, v in ends:
            px, py = (mdates.date2num(day) - x0) / (x1 - x0), (v - y0) / (y1 - y0)
            if all(abs(px - a) > 0.09 or abs(py - b) > 0.07 for a, b in placed):
                end_label(ax, day, v, fmt(v))
                placed.append((px, py))
    fig.suptitle("메인 종목 추이", x=0.02, ha="left", fontsize=16, fontweight="bold")
    bottom = 0.02
    if mains:
        handles = [
            Line2D([], [], color=SERIES[i % len(SERIES)], lw=2, marker="o", ms=7, ls="-" if i < len(SERIES) else "--", label=e.name)
            for i, e in enumerate(mains)
        ]
        fig.legend(handles=handles, loc="lower center", ncol=min(3, len(mains)), fontsize=10)
        bottom = 0.05 + 0.05 * math.ceil(len(mains) / 3)
    fig.tight_layout(rect=(0, bottom, 1, 0.96), w_pad=3)
    save(fig, path)


def chart_exercise_progress(exercises: list[Exercise], path: Path) -> None:
    if not exercises:
        fig, ax = plt.subplots(figsize=(12, 4))
        empty_message(ax, "완료한 세트가 쌓이면 종목별 그래프가 표시됩니다")
        ax.set_title("종목별 진행", loc="left", fontsize=16, pad=12)
        fig.tight_layout()
        save(fig, path)
        return

    rows = math.ceil(len(exercises) / 2)
    height = 3.3 * rows + 1.1
    fig, grid = plt.subplots(rows, 2, figsize=(12, height), squeeze=False)
    cells = list(grid.flat)
    for ax in cells[len(exercises) :]:
        ax.axis("off")
    for ax, ex in zip(cells, exercises):
        xs = list(range(len(ex.sessions)))
        counts = [s.count for s in ex.sessions]
        values = [ex.value(s) for s in ex.sessions]
        color = SERIES[1] if ex.bodyweight else SERIES[0]
        unit = "회" if ex.bodyweight else "kg"

        style_axis(ax)
        title = f"{DAY_LABELS.get(ex.day, '-')} · {ex.name}" + ("  (메인)" if ex.is_main else "")
        ax.set_title(title, loc="left", fontsize=12, pad=20)
        # 세션이 적어도 막대가 칸을 꽉 채우지 않게 최소 4칸 확보
        half = max(len(xs), 4) / 2
        center = (len(xs) - 1) / 2
        ax.set_xlim(center - half, center + half)
        ax.bar(xs, counts, width=0.35, color=BAR)
        # 막대는 아래쪽, 꺾은선은 위쪽에 놓이도록 축 범위를 나눔
        ax.set_ylim(0, max(counts) * 2)
        ax.yaxis.set_major_locator(MaxNLocator(integer=True, nbins=5))
        ax.text(0, 1.03, "완료 세트", transform=ax.transAxes, fontsize=9, color=MUTED)
        step = max(1, math.ceil(len(xs) / 8))
        ticks = xs[::-1][::step][::-1]
        ax.set_xticks(ticks, [ex.sessions[i].date.strftime("%m/%d") for i in ticks])

        twin = ax.twinx()
        style_axis(twin)
        twin.grid(False)
        line(twin, xs, values, color)
        lo, hi = min(values), max(values)
        span = max(hi - lo, 4)
        twin.set_ylim(lo - span * 1.6, hi + span * 0.5)
        twin.yaxis.set_major_locator(MaxNLocator(nbins=6, integer=ex.bodyweight))
        # 아래 여백 때문에 생기는 음수 눈금은 숨김
        ticks_y = [t for t in twin.get_yticks() if t >= 0 and t <= hi + span * 0.5]
        twin.set_yticks(ticks_y)
        twin.text(
            1, 1.03, "총 반복 (회)" if ex.bodyweight else "최고 중량 (kg)",
            transform=twin.transAxes, ha="right", fontsize=9, color=MUTED,
        )
        end_label(twin, xs[-1], values[-1], f"{fmt(values[-1])}{unit}", below=len(values) > 1 and values[-1] < values[-2])

    fig.suptitle("종목별 진행", x=0.02, y=1 - 0.15 / height, va="top", ha="left", fontsize=16, fontweight="bold")
    handles = [Patch(color=BAR, label="완료 세트 (왼쪽 축)")]
    if any(not e.bodyweight for e in exercises):
        handles.append(Line2D([], [], color=SERIES[0], lw=2, marker="o", ms=7, label="최고 중량 kg (오른쪽 축)"))
    if any(e.bodyweight for e in exercises):
        handles.append(Line2D([], [], color=SERIES[1], lw=2, marker="o", ms=7, label="맨몸 총 반복 (오른쪽 축)"))
    fig.legend(handles=handles, loc="upper right", bbox_to_anchor=(0.99, 1 - 0.1 / height), ncol=3, fontsize=10)
    fig.tight_layout(rect=(0, 0, 1, 1 - 0.6 / height), w_pad=3, h_pad=2)
    save(fig, path)


def chart_body_trend(weights, waists, path: Path) -> bool:
    if not weights:
        # 기록이 모두 지워진 경우 오래된 차트가 남지 않게 정리
        path.unlink(missing_ok=True)
        return False
    fig, axes = plt.subplots(1, 2 if waists else 1, figsize=(12, 5.2), squeeze=False)
    ax = axes[0][0]
    style_axis(ax)
    ax.set_title("공복 체중 (kg)", loc="left", fontsize=13, pad=12)
    days, values = zip(*weights)
    ma = moving_average(weights)
    ax.plot(days, values, color=MUTED, lw=1.2, ls=":", marker="o", ms=4, label="일일 공복 체중")
    ax.plot(days, [v for _, v in ma], color=SERIES[0], lw=2.5, marker="o" if len(ma) == 1 else None, ms=7, label="7일 이동평균")
    ax.axhline(TARGET_WEIGHT, color=TEXT, lw=1.5, ls=(0, (6, 4)), label=f"목표 {TARGET_WEIGHT}kg")
    date_axis(ax, list(days))
    pad_y(ax, [*values, TARGET_WEIGHT], 1.0)
    end_label(ax, days[-1], max(ma[-1][1], values[-1]), f"{ma[-1][1]:.1f}")
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.1), ncol=3, fontsize=10)

    if waists:
        ax = axes[0][1]
        style_axis(ax)
        ax.set_title("배꼽 둘레 (cm)", loc="left", fontsize=13, pad=12)
        days, values = zip(*waists)
        line(ax, days, values, SERIES[2])
        date_axis(ax, list(days))
        pad_y(ax, list(values), 1.0)
        end_label(ax, days[-1], values[-1], fmt(values[-1]))
    fig.suptitle("신체 변화", x=0.02, ha="left", fontsize=16, fontweight="bold")
    fig.tight_layout(rect=(0, 0.01, 1, 0.96), w_pad=3)
    save(fig, path)
    return True


# ───────────── README ─────────────


def cell(s: str) -> str:
    return s.replace("\\", "\\\\").replace("|", "\\|").replace("\n", " ")


def signed(v: float, unit: str) -> str:
    v = round(v, 1)
    return f"±0{unit}" if v == 0 else f"{'+' if v > 0 else '-'}{fmt(abs(v))}{unit}"


def build_readme(data: dict, exercises: list[Exercise], sessions: int, weights, has_body: bool) -> str:
    # 실행 시각이 아니라 기록 시각을 써서, 기록이 그대로면 커밋이 생기지 않는다
    ts = num(data.get("updatedAt"))
    updated = datetime.fromtimestamp(ts / 1000, KST) if ts else datetime.now(KST)
    total_sets = sum(s.count for e in exercises for s in e.sessions)

    out = [
        README_START,
        "# V-CUT 150 운동 기록",
        "",
        f"- **마지막 갱신:** {updated:%Y-%m-%d %H:%M} KST",
        f"- **누적 운동 세션:** {sessions}회",
        f"- **총 완료 세트:** {total_sets}세트",
    ]
    if weights:
        current, avg = weights[-1][1], moving_average(weights)[-1][1]
        out += [
            f"- **현재 체중:** {fmt(current)}kg ({weights[-1][0]:%m/%d})",
            f"- **7일 평균:** {avg:.1f}kg · 기준치 {BASELINE_WEIGHT}kg 대비 {signed(avg - BASELINE_WEIGHT, 'kg')}",
        ]
    out += ["", "## 메인 종목", "", "![메인 종목 최고 중량과 추정 1RM 추이](./charts/main_lifts.png)", ""]
    out += ["## 종목별 진행", "", "![종목별 완료 세트와 최고 중량 추이](./charts/exercise_progress.png)", ""]
    out += ["## 신체 변화", ""]
    out += ["![공복 체중과 배꼽 둘레 추이](./charts/body_trend.png)" if has_body else "_공복 체중을 기록하면 그래프가 표시됩니다._", ""]

    out += ["## 종목별 최신 기록", ""]
    if not exercises:
        out += ["_아직 완료한 세트가 없습니다._", ""]
    else:
        out += [
            "| 요일 | 종목 | 최근 기록일 | 완료 세트 | 최고 중량 / 총 횟수 | 최신 세트 상세 |",
            "|:---:|---|:---:|:---:|---|---|",
        ]
        for ex in exercises:
            last = ex.sessions[-1]
            unit = "회" if ex.bodyweight else "kg"
            value = f"{fmt(ex.value(last))}{unit}"
            if len(ex.sessions) > 1:
                value += f" ({signed(ex.value(last) - ex.value(ex.sessions[-2]), unit)})"
            else:
                value += " (첫 기록)"
            detail = ", ".join(f"{r}회" if ex.bodyweight else f"{fmt(kg)}kg×{r}" for kg, r in last.sets)
            name = f"**{cell(ex.name)}**" if ex.is_main else cell(ex.name)
            out.append(
                f"| {DAY_LABELS.get(ex.day, '-')} | {name} | {last.date:%Y-%m-%d} | {last.count} | {value} | {detail} |"
            )
        out.append("")
    out.append(README_END)
    return "\n".join(out)


def write_readme(path: Path, block: str) -> None:
    """자동 생성 구간만 교체하고, 그 아래 직접 쓴 문서는 보존한다."""
    old = path.read_text(encoding="utf-8") if path.exists() else ""
    if README_START in old and README_END in old:
        head, rest = old.split(README_START, 1)
        new = head + block + rest.split(README_END, 1)[1]
    else:
        new = block + "\n\n" + old if old.strip() else block + "\n"
    if new != old:
        path.write_text(new, encoding="utf-8", newline="\n")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", type=Path, default=None)
    ap.add_argument("--out", type=Path, default=ROOT)
    args = ap.parse_args()

    source = args.data or find_data_file()
    data = as_dict(json.loads(source.read_text(encoding="utf-8")))
    exercises, sessions = load_exercises(data)
    weights, waists = load_daily(data, "weight"), load_daily(data, "waist")

    setup_style()
    charts = args.out / "charts"
    chart_main_lifts(exercises, charts / "main_lifts.png")
    chart_exercise_progress(exercises, charts / "exercise_progress.png")
    has_body = chart_body_trend(weights, waists, charts / "body_trend.png")
    write_readme(args.out / "README.md", build_readme(data, exercises, sessions, weights, has_body))
    print(f"완료: 종목 {len(exercises)}개, 세션 {sessions}회, 체중 {len(weights)}건, 둘레 {len(waists)}건")


if __name__ == "__main__":
    main()
