import React, { useEffect, useState } from 'react';
import { WifiOff, RefreshCw, CheckCircle2, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export const OfflineBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineToastDismissed, setOfflineToastDismissed] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(err: unknown) {
      console.warn('SW registration skipped:', err);
    },
  });

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => {
      setIsOnline(false);
      setOfflineToastDismissed(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return (
    <>
      {!isOnline && !offlineToastDismissed && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 border-b border-[var(--status-warn)]/40 bg-[var(--bg-control)] px-4 py-2 text-xs text-[var(--text-primary)]"
        >
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-[var(--status-warn)]" />
            <span>
              OFFLINE MODE · Core studios, workflows, and cached assets remain operational locally.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOfflineToastDismissed(true)}
            className="rounded-[3px] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-card)]"
            aria-label="Dismiss offline banner"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {(needRefresh || offlineReady) && (
        <div className="of-sheet fixed bottom-4 right-4 z-50 flex max-w-sm items-center gap-3 border-[var(--border-strong)] px-4 py-3 text-xs text-[var(--text-primary)]">
          {needRefresh ? (
            <>
              <RefreshCw className="h-4 w-4 shrink-0 text-[var(--accent)]" />
              <div className="flex-1 font-medium">New offline bundle cached.</div>
              <button
                type="button"
                onClick={() => updateServiceWorker(true)}
                className="of-cta px-2.5 py-1 text-xs font-semibold"
              >
                Reload
              </button>
              <button
                type="button"
                onClick={() => setNeedRefresh(false)}
                className="rounded-[3px] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                aria-label="Close update notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--status-ok)]" />
              <div className="flex-1 font-medium">Ready for offline use.</div>
              <button
                type="button"
                onClick={() => setOfflineReady(false)}
                className="rounded-[3px] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                aria-label="Close offline notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
};
