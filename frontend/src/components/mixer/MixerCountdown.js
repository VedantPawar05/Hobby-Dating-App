'use client';

import React, { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';

function formatRemaining(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [
    String(hours).padStart(2, '0'),
    String(minutes).padStart(2, '0'),
    String(seconds).padStart(2, '0'),
  ].join(':');
}

export function MixerCountdown({ expiresAt, onExpire }) {
  const [remainingMs, setRemainingMs] = useState(() =>
    expiresAt ? Math.max(0, new Date(expiresAt).getTime() - Date.now()) : 0
  );

  useEffect(() => {
    if (!expiresAt) return undefined;

    const targetMs = new Date(expiresAt).getTime();

    const tick = () => {
      const diff = Math.max(0, targetMs - Date.now());
      setRemainingMs(diff);
      if (diff <= 0 && onExpire) {
        onExpire();
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, onExpire]);

  return (
    <div className="inline-flex items-center gap-2.5 bg-white/10 rounded-full pl-3.5 pr-2 py-1.5">
      <Clock className="w-4 h-4 text-[#B5F261] shrink-0" aria-hidden="true" />
      <span className="text-xs font-semibold text-[#F8F5EE]/85">
        <span className="sm:hidden">Closes in:</span>
        <span className="hidden sm:inline">Window Closes In:</span>
      </span>
      <span className="font-mono-num text-xs font-extrabold text-[#123524] bg-[#B5F261] px-3 py-1 rounded-full tabular-nums">
        {formatRemaining(remainingMs)}
      </span>
    </div>
  );
}

export default MixerCountdown;
