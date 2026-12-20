import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#171614] hover:bg-[#F2EFEA] transition-colors whitespace-nowrap shrink-0'
            : 'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E1D8] bg-white text-sm font-medium text-[#171614] hover:bg-[#F2EFEA] transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-4 h-4 text-[#2D4F3C]" aria-hidden="true" />
        <span>{isIOS ? 'Add to Home' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl p-6 shadow-xl animate-sheet-up sm:animate-fade-in pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="install-guide-title" className="font-display text-xl font-semibold text-[#171614]">
                Get the mobile app
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-[#5C5852] hover:bg-[#F2EFEA] transition-colors"
                aria-label="Close install instructions"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-4 space-y-3 text-sm text-[#5C5852] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#171614]">1.</span>
                  <span>
                    Tap the <strong className="text-[#171614] inline-flex items-center gap-1">Share <Share className="w-3.5 h-3.5" /></strong> icon in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#171614]">2.</span>
                  <span>Scroll down and select <strong className="text-[#171614]">Add to Home Screen</strong>.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#171614]">3.</span>
                  <span>Open <strong className="text-[#171614]">Cravio</strong> from your home screen for one-tap ordering and offline menu browsing.</span>
                </li>
              </ol>
            ) : (
              <p className="mt-4 text-sm text-[#5C5852] leading-relaxed">
                Install Cravio directly from your browser menu (<strong className="text-[#171614]">Install app</strong> or <strong className="text-[#171614]">Add to Home Screen</strong>) to launch it like a native mobile app with offline menu access.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-lg bg-[#2D4F3C] text-white text-sm font-medium hover:bg-[#233E2F] transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
