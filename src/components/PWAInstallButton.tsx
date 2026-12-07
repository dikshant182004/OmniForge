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
        className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-700 transition hover:bg-cyan-500/20 dark:text-cyan-300 whitespace-nowrap shrink-0"
        title="Install OmniForge for instant offline desktop & mobile access"
      >
        <Download className="h-3.5 w-3.5" />
        <span>Install App</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Install OmniForge on iOS"
        >
          <div className="aurora-card relative w-full max-w-md rounded-2xl p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-500/10 hover:text-slate-200"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mb-3 flex items-center gap-2.5 text-cyan-400">
              <Smartphone className="h-5 w-5" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Install OmniForge on iPhone / iPad
              </h3>
            </div>
            <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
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
