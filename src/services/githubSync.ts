import type { AppData, GitHubConfig } from '../types';
import { mergeData, normalizeData } from '../utils/data';
import { todayISO } from '../utils/date';

const CONFIG_KEY = 'vcut150.github.config';
const SHA_KEY = 'vcut150.github.sha';
const LAST_SYNC_KEY = 'vcut150.github.lastSync';

/* ───────────── UTF-8 safe Base64 ─────────────
 * btoa/atob는 Latin-1만 처리하므로 한글이 들어가면 InvalidCharacterError 발생.
 * TextEncoder/TextDecoder로 UTF-8 바이트 배열을 거쳐 변환한다.
 */
export function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export function base64ToUtf8(b64: string): string {
  const binary = atob(b64.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/* ───────────── 설정 (localStorage 전용) ───────────── */

export const DEFAULT_PATH = 'data/vcut-log.json';

export function loadConfig(): GitHubConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) return { owner: '', repo: '', path: DEFAULT_PATH, token: '', ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return { owner: '', repo: '', path: DEFAULT_PATH, token: '' };
}

export function saveConfig(cfg: GitHubConfig) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
  localStorage.removeItem(SHA_KEY); // 대상이 바뀌었을 수 있으므로 sha 초기화
}

export function isConfigured(cfg: GitHubConfig): boolean {
  return !!(cfg.owner.trim() && cfg.repo.trim() && cfg.path.trim() && cfg.token.trim());
}

export function getLastSync(): number | null {
  const v = localStorage.getItem(LAST_SYNC_KEY);
  return v ? Number(v) : null;
}

function setLastSync() {
  const now = Date.now();
  localStorage.setItem(LAST_SYNC_KEY, String(now));
  return now;
}

/* ───────────── GitHub Contents API ───────────── */

export class GitHubSyncError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

const encodePath = (p: string) =>
  p
    .replace(/^\/+/, '')
    .split('/')
    .map(encodeURIComponent)
    .join('/');

function contentsUrl(cfg: GitHubConfig) {
  return `https://api.github.com/repos/${encodeURIComponent(cfg.owner.trim())}/${encodeURIComponent(
    cfg.repo.trim(),
  )}/contents/${encodePath(cfg.path.trim())}`;
}

function headers(cfg: GitHubConfig): HeadersInit {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${cfg.token.trim()}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

function explain(status: number, fallback: string): string {
  switch (status) {
    case 401:
      return '인증 실패 (401): PAT를 확인하세요.';
    case 403:
      return '권한 없음 (403): PAT의 Contents Read/Write 권한 또는 API 한도를 확인하세요.';
    case 404:
      return '리포지토리를 찾을 수 없음 (404): Owner/Repo 이름과 PAT 접근 범위를 확인하세요.';
    case 409:
      return '충돌 (409): 원격 파일이 변경되었습니다. 다시 시도하세요.';
    case 422:
      return '요청 오류 (422): 경로 또는 sha가 올바르지 않습니다.';
    default:
      return fallback;
  }
}

interface RemoteFile {
  data: AppData;
  sha: string;
}

/** 원격 파일 조회. 파일이 없으면 null (404) */
async function fetchRemote(cfg: GitHubConfig): Promise<RemoteFile | null> {
  if (!navigator.onLine) throw new GitHubSyncError('오프라인 상태입니다. 로컬에는 안전하게 저장되어 있어요.');
  const url = `${contentsUrl(cfg)}?t=${Date.now()}${cfg.branch ? `&ref=${encodeURIComponent(cfg.branch)}` : ''}`;
  const res = await fetch(url, { headers: headers(cfg), cache: 'no-store' });

  if (res.status === 404) {
    // 리포 자체가 없는지 / 파일만 없는지 구분
    const repoRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(cfg.owner.trim())}/${encodeURIComponent(cfg.repo.trim())}`,
      { headers: headers(cfg), cache: 'no-store' },
    );
    if (repoRes.status === 404) throw new GitHubSyncError(explain(404, ''), 404);
    if (!repoRes.ok) throw new GitHubSyncError(explain(repoRes.status, `GitHub 오류 (${repoRes.status})`), repoRes.status);
    return null;
  }
  if (!res.ok) throw new GitHubSyncError(explain(res.status, `GitHub 오류 (${res.status})`), res.status);

  const json = (await res.json()) as { sha: string; content?: string; encoding?: string; git_url?: string };
  let content = json.content ?? '';

  // 1MB 초과 파일은 content가 비어 있음 → blob API로 조회
  if (json.encoding === 'none' || !content) {
    const blobRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(cfg.owner.trim())}/${encodeURIComponent(
        cfg.repo.trim(),
      )}/git/blobs/${json.sha}`,
      { headers: headers(cfg), cache: 'no-store' },
    );
    if (!blobRes.ok) throw new GitHubSyncError(explain(blobRes.status, '대용량 파일 조회 실패'), blobRes.status);
    content = ((await blobRes.json()) as { content: string }).content;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(base64ToUtf8(content));
  } catch {
    throw new GitHubSyncError('원격 JSON 파싱 실패: 파일 형식을 확인하세요.');
  }
  localStorage.setItem(SHA_KEY, json.sha);
  return { data: normalizeData(parsed), sha: json.sha };
}

/** Pull: 원격 데이터를 로컬과 병합해 반환 */
export async function pullFromGitHub(cfg: GitHubConfig, local: AppData): Promise<{ data: AppData; found: boolean; at: number }> {
  const remote = await fetchRemote(cfg);
  if (!remote) return { data: local, found: false, at: setLastSync() };
  return { data: mergeData(local, remote.data), found: true, at: setLastSync() };
}

/**
 * Push: 최신 sha 확인 → 원격과 병합 → PUT.
 * 파일이 없으면(404) sha 없이 최초 생성. 409 발생 시 1회 재시도.
 */
export async function pushToGitHub(cfg: GitHubConfig, local: AppData, attempt = 0): Promise<{ data: AppData; at: number }> {
  const remote = await fetchRemote(cfg);
  const merged = remote ? mergeData(local, remote.data) : { ...local, updatedAt: Date.now() };

  const body: Record<string, string> = {
    message: `log: ${todayISO()} workout & diet sync`,
    content: utf8ToBase64(JSON.stringify(merged, null, 2)),
  };
  if (remote?.sha) body.sha = remote.sha;
  if (cfg.branch) body.branch = cfg.branch;

  const res = await fetch(contentsUrl(cfg), {
    method: 'PUT',
    headers: { ...headers(cfg), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if ((res.status === 409 || res.status === 422) && attempt < 1) {
    return pushToGitHub(cfg, merged, attempt + 1);
  }
  if (!res.ok) throw new GitHubSyncError(explain(res.status, `저장 실패 (${res.status})`), res.status);

  const json = (await res.json()) as { content?: { sha?: string } };
  if (json.content?.sha) localStorage.setItem(SHA_KEY, json.content.sha);
  return { data: merged, at: setLastSync() };
}
