import React, { useEffect, useState } from 'react';
import { Download, WifiOff } from 'lucide-react';

import { UiLocale, getTranslations } from '../lib/i18n/translations.ts';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallButton: React.FC<{ uiLocale?: UiLocale }> = ({ uiLocale = 'en' }) => {
  const t = getTranslations(uiLocale);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);
    setIsIOS(/iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase()));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isInstalled) return null;

  if (deferredPrompt) {
    return (
      <button
        type="button"
        onClick={async () => {
          await deferredPrompt.prompt();
          const { outcome } = await deferredPrompt.userChoice;
          if (outcome === 'accepted') setIsInstalled(true);
          setDeferredPrompt(null);
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] text-xs font-medium text-[#1A1916] dark:text-[#F3F5F7] hover:bg-[#F2EFE9] dark:hover:bg-[#222B32] whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        {t.installApp}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] text-xs font-medium text-[#1A1916] dark:text-[#F3F5F7] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          {t.installApp}
        </button>
        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#1C2329] p-6 border border-[#E2DDD3] dark:border-[#2C363F]">
              <h3 className="text-base font-semibold mb-2">Install Marker on iPhone or iPad</h3>
              <p className="text-sm text-[#5C5850] dark:text-[#9AA5B1] mb-4">
                Tap Share in Safari, then choose Add to Home Screen for full offline whiteboard access.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{ uiLocale?: UiLocale }> = ({ uiLocale = 'en' }) => {
  const t = getTranslations(uiLocale);
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  if (online) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-[#C2410C]/40 bg-[#FAF8F3] dark:bg-[#1C2329] px-3 py-1.5 text-xs font-medium text-[#C2410C] dark:text-[#FB923C] shadow-sm">
      <WifiOff className="w-3.5 h-3.5" />
      <span>{t.offlineMode}</span>
    </div>
  );
};
