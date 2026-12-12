/** A gift's optional opening day (YYYY-MM-DD) unlocks at midnight in the receiver's own time zone. */
export function unlockTime(opensOn?: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(opensOn ?? '');
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
  const date = new Date(year, month, day);
  // new Date rolls invalid days over (Feb 30 -> Mar 2); reject those
  return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day ? date : null;
}

/** Milliseconds until the gift opens; zero or less means it is open. */
export function msUntilUnlock(opensOn: string | undefined, now: Date): number {
  const unlock = unlockTime(opensOn);
  return unlock ? unlock.getTime() - now.getTime() : 0;
}
