import { useEffect, useRef } from 'react';

/** active 동안 화면 꺼짐 방지 (Screen Wake Lock API). 탭 복귀 시 자동 재요청. */
export function useWakeLock(active: boolean) {
  const lockRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let cancelled = false;

    const acquire = async () => {
      if (!active || document.visibilityState !== 'visible' || lockRef.current) return;
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) {
          void lock.release();
          return;
        }
        lockRef.current = lock;
        lock.addEventListener('release', () => {
          if (lockRef.current === lock) lockRef.current = null;
        });
      } catch {
        /* 배터리 절약 모드 등으로 거부될 수 있음 */
      }
    };

    const release = () => {
      const l = lockRef.current;
      lockRef.current = null;
      if (l) void l.release().catch(() => undefined);
    };

    if (active) void acquire();
    else release();

    const onVis = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      if (!active) release();
    };
  }, [active]);

  useEffect(
    () => () => {
      if (lockRef.current) void lockRef.current.release().catch(() => undefined);
    },
    [],
  );
}

export function vibrate(pattern: number | number[]) {
  try {
    if ('vibrate' in navigator) navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}
