"use client";

import { useEffect } from "react";

export function PwaRegister() {
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      window.location.protocol !== "file:"
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Non-blocking: service worker registration can fail on unsupported setups
      });
    }
  }, []);

  return null;
}
