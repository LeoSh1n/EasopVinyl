export const MAX_HISTORY_ITEMS = 24;

export function recordListenedTrack(
  historyIds: string[],
  trackId: string,
  maxItems = MAX_HISTORY_ITEMS
): string[] {
  if (!trackId) return historyIds;
  const deduped = historyIds.filter((id) => id !== trackId);
  return [trackId, ...deduped].slice(0, maxItems);
}

export function removeListenedTrack(historyIds: string[], trackId: string): string[] {
  if (!historyIds.includes(trackId)) return historyIds;
  return historyIds.filter((id) => id !== trackId);
}
