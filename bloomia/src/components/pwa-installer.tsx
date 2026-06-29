"use client";

import { useState, useEffect } from "react";
import { Sparkles, X, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// چک کن اگه از قبل نصب شده (فقط در کلاینت)
function checkIfStandalone() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches;
}

export function PWAInstaller() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [isInstalled, setIsInstalled] = useState(checkIfStandalone);

  useEffect(() => {
    // اگه از قبل نصب شده، کاری نکن
    if (isInstalled) return;

    // اگه iOS هست، راهنمای دستی نشون بده
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const iosInstalled = localStorage.getItem("bloomia-ios-installed");

    if (isIOS && !iosInstalled) {
      // بعد از ۳ ثانیه راهنما رو نشون بده
      const timer = setTimeout(() => setShowBanner(true), 3000);
      return () => clearTimeout(timer);
    }

    // برای Android/Desktop
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowBanner(true);
    };

    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", () => {
      setIsInstalled(true);
      setShowBanner(false);
    });

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
    };
  }, [isInstalled]);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;

    if (choice.outcome === "accepted") {
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
    setShowBanner(false);
  };

  const handleIOSDismiss = () => {
    localStorage.setItem("bloomia-ios-installed", "1");
    setShowBanner(false);
  };

  if (isInstalled || !showBanner) return null;

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm z-50 animate-in slide-in-from-bottom-4">
      <div className="bg-gradient-to-l from-rose-500 to-purple-600 text-white rounded-2xl shadow-2xl p-4 border border-rose-300">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-sm mb-1">
              نصب بلومیا روی گوشی 📱
            </h3>
            {isIOS ? (
              <p className="text-xs text-white/90 mb-3">
                برای نصب: دکمه Share <span className="font-mono">⎋</span> رو بزن، بعد
                «Add to Home Screen» <span className="font-mono">+</span> رو انتخاب کن.
              </p>
            ) : (
              <p className="text-xs text-white/90 mb-3">
                بلومیا رو نصب کن تا همیشه روی گوشیت باشه و آفلاین هم کار کنه!
              </p>
            )}
            <div className="flex gap-2">
              {!isIOS && (
                <Button
                  onClick={handleInstall}
                  size="sm"
                  className="bg-white text-rose-600 hover:bg-rose-50 text-xs font-bold"
                >
                  <Download className="w-3.5 h-3.5 ml-1" />
                  نصب
                </Button>
              )}
              <Button
                onClick={isIOS ? handleIOSDismiss : () => setShowBanner(false)}
                size="sm"
                variant="ghost"
                className="text-white hover:bg-white/20 text-xs"
              >
                {isIOS ? "فهمیدم" : "بعداً"}
              </Button>
            </div>
          </div>
          {!isIOS && (
            <button
              onClick={() => setShowBanner(false)}
              className="text-white/70 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

