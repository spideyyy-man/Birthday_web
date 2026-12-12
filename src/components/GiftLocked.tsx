import { useEffect, useState } from 'react';
import { msUntilUnlock, unlockTime } from '../core/giftLock';

interface GiftLockedProps {
  recipientName: string;
  opensOn?: string;
  onUnlock: () => void;
}

/** Shown to the receiver instead of the gift until its opening day. */
export function GiftLocked({ recipientName, opensOn, onUnlock }: GiftLockedProps) {
  const [now, setNow] = useState(() => new Date());
  const remaining = msUntilUnlock(opensOn, now);

  useEffect(() => {
    if (remaining <= 0) {
      onUnlock();
      return;
    }
    const timer = window.setTimeout(() => setNow(new Date()), 1000);
    return () => window.clearTimeout(timer);
  }, [now, remaining, onUnlock]);

  const dateLabel = unlockTime(opensOn)?.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const total = Math.max(0, Math.ceil(remaining / 1000));
  const parts = [
    { label: 'days', value: Math.floor(total / 86400) },
    { label: 'hours', value: Math.floor((total % 86400) / 3600) },
    { label: 'minutes', value: Math.floor((total % 3600) / 60) },
    { label: 'seconds', value: total % 60 },
  ];

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-[#181316] px-6 text-center text-[#E8DCC7]">
      <div className="max-w-md">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C29A65]">
          A gift for {recipientName || 'you'}
        </p>
        <h1 className="mt-4 font-display text-3xl font-medium leading-tight sm:text-4xl">
          It opens on {dateLabel}
        </h1>
        <p className="mt-3 text-sm text-[#B8A894]">No peeking. Come back then, or keep this page open.</p>
        <ol className="mt-8 grid grid-cols-4 gap-2 sm:gap-3" aria-hidden="true">
          {parts.map((part) => (
            <li key={part.label} className="rounded-md border border-[#C29A65]/28 bg-white/[0.03] px-2 py-3">
              <span className="block font-display text-2xl tabular-nums sm:text-3xl">{part.value}</span>
              <span className="mt-1 block text-[11px] uppercase tracking-[0.12em] text-[#8E7F75]">{part.label}</span>
            </li>
          ))}
        </ol>
        <p className="sr-only">
          Opens in {parts[0].value} days and {parts[1].value} hours.
        </p>
      </div>
    </main>
  );
}
