import { useRef, useState } from 'react';
import { CloudDownload, CloudUpload, Database, Download, Eye, EyeOff, Github, ListChecks, Trash2, Upload } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { DEFAULT_PATH, isConfigured } from '../services/githubSync';
import { createDemoData, normalizeData, resetLogs } from '../utils/data';
import { formatDateTime, todayISO } from '../utils/date';
import { RoutineEditor } from '../components/RoutineEditor';
import { Badge, Card } from '../components/ui';
import type { GitHubConfig } from '../types';

const input = 'min-h-[44px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-sm outline-none focus:border-green-500';

/** https://github.com/owner/repo(.git) → { owner, repo } */
function parseRepoUrl(url: string): { owner: string; repo: string } | null {
  const m = url.trim().match(/github\.com[/:]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i);
  return m ? { owner: m[1], repo: m[2] } : null;
}

export function SettingsTab() {
  const { data, replace, config, setConfig, sync, push, pull, toast } = useStore();
  const [form, setForm] = useState<GitHubConfig>(config);
  const [showToken, setShowToken] = useState(false);
  const [repoUrl, setRepoUrl] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const dirty = JSON.stringify(form) !== JSON.stringify(config);
  const configured = isConfigured(config);

  const saveForm = () => {
    setConfig({ ...form, owner: form.owner.trim(), repo: form.repo.trim(), path: form.path.trim() || DEFAULT_PATH, token: form.token.trim() });
    toast('GitHub 설정 저장 (이 기기 localStorage에만 보관)', 'ok');
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vcut-log-${todayISO()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const importJson = async (file: File) => {
    try {
      const parsed = normalizeData(JSON.parse(await file.text()));
      if (!confirm('현재 로컬 데이터를 가져온 파일로 덮어쓸까요?')) return;
      replace({ ...parsed, updatedAt: Date.now() });
      toast('JSON 가져오기 완료', 'ok');
    } catch {
      toast('JSON 파일을 읽을 수 없습니다', 'error');
    }
  };

  const statusBadge =
    sync.status === 'syncing' ? (
      <Badge tone="sky">동기화 중…</Badge>
    ) : sync.status === 'ok' ? (
      <Badge tone="green">정상</Badge>
    ) : sync.status === 'error' ? (
      <Badge tone="red">오류</Badge>
    ) : configured ? (
      <Badge>대기</Badge>
    ) : (
      <Badge tone="orange">미설정</Badge>
    );

  return (
    <div className="space-y-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <h1 className="text-xl font-black">설정 & 동기화</h1>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-bold">
            <Github size={18} /> GitHub 연동
          </h2>
          {statusBadge}
        </div>

        <div className="space-y-2">
          <label className="block text-xs text-zinc-400">
            리포지토리 URL 붙여넣기 (Owner/Repo 자동 입력)
            <input
              value={repoUrl}
              onChange={(e) => {
                setRepoUrl(e.target.value);
                const p = parseRepoUrl(e.target.value);
                if (p) setForm((f) => ({ ...f, ...p }));
              }}
              placeholder="https://github.com/<owner>/<repo>.git"
              className={input}
              autoCapitalize="off"
              autoCorrect="off"
            />
          </label>
          <label className="block text-xs text-zinc-400">
            Owner (GitHub Username)
            <input value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} className={input} autoCapitalize="off" />
          </label>
          <label className="block text-xs text-zinc-400">
            Private Data Repo Name
            <input
              value={form.repo}
              onChange={(e) => setForm({ ...form, repo: e.target.value })}
              placeholder="vcut-150-data"
              className={input}
              autoCapitalize="off"
            />
          </label>
          <label className="block text-xs text-zinc-400">
            File Path
            <input
              value={form.path}
              onChange={(e) => setForm({ ...form, path: e.target.value })}
              placeholder={DEFAULT_PATH}
              className={input}
              autoCapitalize="off"
            />
          </label>
          <label className="block text-xs text-zinc-400">
            Fine-grained PAT (Contents: Read and write)
            <div className="flex gap-2">
              <input
                type={showToken ? 'text' : 'password'}
                value={form.token}
                onChange={(e) => setForm({ ...form, token: e.target.value })}
                placeholder="github_pat_…"
                className={input}
                autoComplete="off"
                autoCapitalize="off"
              />
              <button
                type="button"
                onClick={() => setShowToken((s) => !s)}
                className="min-h-[44px] rounded-xl bg-zinc-800 px-3"
                aria-label="토큰 표시 전환"
              >
                {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>
          <button
            type="button"
            onClick={saveForm}
            disabled={!dirty}
            className="min-h-[44px] w-full rounded-xl bg-zinc-100 font-bold text-zinc-950 disabled:opacity-40"
          >
            {dirty ? '설정 저장' : '저장됨'}
          </button>
          <p className="text-[11px] leading-relaxed text-zinc-500">
            토큰은 이 기기의 localStorage에만 저장되며 코드·리포에 포함되지 않습니다. 데이터 리포 1개에만 접근 가능한 Fine-grained PAT를 권장합니다.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void pull()}
            disabled={!configured || sync.status === 'syncing'}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 text-sm font-bold disabled:opacity-40"
          >
            <CloudDownload size={18} /> GitHub에서 불러오기
          </button>
          <button
            type="button"
            onClick={() => void push()}
            disabled={!configured || sync.status === 'syncing'}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-green-500 text-sm font-bold text-zinc-950 disabled:opacity-40"
          >
            <CloudUpload size={18} /> 지금 GitHub에 저장
          </button>
        </div>
        <div className="mt-2 text-xs text-zinc-500">
          마지막 동기화: {sync.lastSyncAt ? formatDateTime(sync.lastSyncAt) : '없음'}
          {sync.message && <div className={sync.status === 'error' ? 'text-red-400' : 'text-zinc-400'}>{sync.message}</div>}
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 flex items-center gap-2 font-bold">
          <Database size={18} /> 로컬 백업
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={exportJson} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-zinc-800 text-sm font-semibold">
            <Download size={16} /> JSON 내보내기
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-zinc-800 text-sm font-semibold"
          >
            <Upload size={16} /> JSON 가져오기
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importJson(f);
              e.target.value = '';
            }}
          />
        </div>
        <button
          type="button"
          onClick={() => setEditorOpen(true)}
          className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-zinc-800 text-sm font-semibold"
        >
          <ListChecks size={16} /> 루틴 종목 / 메모 편집
        </button>
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">테스트 도구</h2>
        <p className="mb-3 text-xs text-zinc-500">
          기록 {Object.keys(data.workouts).length}건 · 일일 로그 {Object.keys(data.daily).length}건
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              if (confirm('기존 운동/일일 기록을 샘플 데모 데이터(최근 7주)로 교체할까요? 루틴은 유지됩니다.')) {
                replace(createDemoData(data));
                toast('샘플 데모 데이터 채움', 'ok');
              }
            }}
            className="min-h-[48px] rounded-xl border border-sky-500/50 bg-sky-500/10 text-sm font-semibold text-sky-300"
          >
            샘플 데모 데이터 채우기
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm('모든 운동/일일 기록을 삭제할까요? (루틴·GitHub 설정은 유지)')) {
                replace(resetLogs(data));
                toast('기록 초기화 완료', 'info');
              }
            }}
            className="flex min-h-[48px] items-center justify-center gap-1 rounded-xl border border-red-500/50 bg-red-500/10 text-sm font-semibold text-red-300"
          >
            <Trash2 size={16} /> 초기화
          </button>
        </div>
        <p className="mt-2 text-[11px] text-zinc-600">주의: 초기화 후 Push하면 원격 기록은 병합 방식이라 삭제되지 않습니다.</p>
      </Card>

      <p className="pb-2 text-center text-[11px] text-zinc-600">V-CUT 150 · Local-First PWA</p>

      {editorOpen && <RoutineEditor open={editorOpen} onClose={() => setEditorOpen(false)} />}
    </div>
  );
}
