import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { canPrompt, isInstalled, isIOS, triggerInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;
  if (!canPrompt && !isIOS) return null;

  const handleClick = async () => {
    if (canPrompt) {
      await triggerInstall();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="of-control inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shrink-0"
        title="Install OmniForge for offline desktop & mobile access"
      >
        <Download className="h-3.5 w-3.5 text-[var(--tech-blue)]" />
        <span className="hidden sm:inline">Install App</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install OmniForge on iOS"
        >
          <div className="of-sheet relative w-full max-w-md border-[var(--border-strong)] p-6">
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="absolute right-4 top-4 rounded-[3px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-control)]"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mb-3 flex items-center gap-2.5 text-[var(--accent)]">
              <Smartphone className="h-5 w-5" />
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Install OmniForge on iPhone / iPad
              </h3>
            </div>
            <ol className="space-y-2 text-sm text-[var(--text-muted)]">
              <li>1. Tap the Safari Share icon at the bottom of your screen.</li>
              <li>2. Scroll down and select “Add to Home Screen”.</li>
              <li>3. Launch OmniForge anytime offline from your Home Screen.</li>
            </ol>
          </div>
        </div>
      )}
    </>
  );
};
