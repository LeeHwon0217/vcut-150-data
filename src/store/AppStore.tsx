import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppData, DailyLog, GitHubConfig, SyncState } from '../types';
import { emptyDaily, loadLocal, saveLocal } from '../utils/data';
import {
  getLastSync,
  isConfigured,
  loadConfig,
  pullFromGitHub,
  pushToGitHub,
  saveConfig,
} from '../services/githubSync';

interface Toast {
  id: number;
  text: string;
  tone: 'ok' | 'error' | 'info';
}

interface Store {
  data: AppData;
  /** draft를 직접 수정하는 updater (structuredClone 기반 불변 업데이트) */
  update: (fn: (draft: AppData) => void) => void;
  replace: (data: AppData) => void;
  updateDaily: (date: string, fn: (d: DailyLog) => void) => void;
  config: GitHubConfig;
  setConfig: (cfg: GitHubConfig) => void;
  sync: SyncState;
  push: () => Promise<boolean>;
  pull: () => Promise<boolean>;
  toast: (text: string, tone?: Toast['tone']) => void;
  toasts: Toast[];
}

const Ctx = createContext<Store | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(loadLocal);
  const dataRef = useRef(data);
  dataRef.current = data;

  const [config, setConfigState] = useState<GitHubConfig>(loadConfig);
  const [sync, setSync] = useState<SyncState>({ status: 'idle', lastSyncAt: getLastSync(), message: '' });
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Local-First: 모든 변경 즉시 localStorage 저장
  useEffect(() => {
    saveLocal(data);
  }, [data]);

  const toast = useCallback((text: string, tone: Toast['tone'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const update = useCallback((fn: (draft: AppData) => void) => {
    setData((prev) => {
      const draft = structuredClone(prev);
      fn(draft);
      draft.updatedAt = Date.now();
      return draft;
    });
  }, []);

  const replace = useCallback((next: AppData) => setData(next), []);

  const updateDaily = useCallback(
    (date: string, fn: (d: DailyLog) => void) =>
      update((draft) => {
        const d = draft.daily[date] ?? emptyDaily(date);
        fn(d);
        d.updatedAt = Date.now();
        draft.daily[date] = d;
      }),
    [update],
  );

  const setConfig = useCallback((cfg: GitHubConfig) => {
    saveConfig(cfg);
    setConfigState(cfg);
  }, []);

  const push = useCallback(async () => {
    if (!isConfigured(config)) {
      toast('로컬 저장 완료 · GitHub 설정이 없어 업로드는 건너뜀', 'info');
      return false;
    }
    setSync((s) => ({ ...s, status: 'syncing', message: '저장 중…' }));
    try {
      const { data: merged, at } = await pushToGitHub(config, dataRef.current);
      setData(merged);
      setSync({ status: 'ok', lastSyncAt: at, message: 'GitHub 저장 완료' });
      toast('GitHub 저장 완료', 'ok');
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setSync((s) => ({ ...s, status: 'error', message: msg }));
      toast(msg, 'error');
      return false;
    }
  }, [config, toast]);

  const pull = useCallback(async () => {
    if (!isConfigured(config)) {
      toast('GitHub 설정을 먼저 입력하세요', 'error');
      return false;
    }
    setSync((s) => ({ ...s, status: 'syncing', message: '불러오는 중…' }));
    try {
      const { data: merged, found, at } = await pullFromGitHub(config, dataRef.current);
      setData(merged);
      const msg = found ? 'GitHub에서 불러와 병합 완료' : '원격 파일 없음 — 첫 Push 시 생성됩니다';
      setSync({ status: 'ok', lastSyncAt: at, message: msg });
      toast(msg, found ? 'ok' : 'info');
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setSync((s) => ({ ...s, status: 'error', message: msg }));
      toast(msg, 'error');
      return false;
    }
  }, [config, toast]);

  const value = useMemo<Store>(
    () => ({ data, update, replace, updateDaily, config, setConfig, sync, push, pull, toast, toasts }),
    [data, update, replace, updateDaily, config, setConfig, sync, push, pull, toast, toasts],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used within AppStoreProvider');
  return s;
}
