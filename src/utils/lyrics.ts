import type { LyricLine } from '../types';
import { parseTimeString } from './youtube';

const LRC_TAG_REGEX = /\[(\d{1,2}:\d{2}(?:\.\d{1,3})?)\]/g;

/**
 * Formats seconds to LRC timestamp [mm:ss.xx].
 */
export function formatLrcTag(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const hundredths = Math.floor((safe - Math.floor(safe)) * 100);
  return `[${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}]`;
}

/**
 * Parses either LRC-formatted text ("[mm:ss.xx] line") or plain newline-separated lines.
 * If no timestamps exist, distributes lines evenly across duration.
 */
export function parseLyricsInput(raw: string, duration: number): LyricLine[] {
  const normalizedDuration = duration > 10 ? duration : 180;
  const rows = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (rows.length === 0) return [];

  const timed: LyricLine[] = [];
  let hasAnyTimestamp = false;

  rows.forEach((row, rowIdx) => {
    const matches = [...row.matchAll(LRC_TAG_REGEX)];
    if (matches.length > 0) {
      hasAnyTimestamp = true;
      const cleanText = row.replace(LRC_TAG_REGEX, '').trim();
      if (!cleanText) return;
      matches.forEach((m, mIdx) => {
        const parsed = parseTimeString(m[1]);
        if (parsed !== null) {
          timed.push({
            id: `l-${rowIdx}-${mIdx}-${Math.round(parsed * 100)}`,
            time: parsed,
            text: cleanText,
          });
        }
      });
    }
  });

  if (hasAnyTimestamp && timed.length > 0) {
    return timed.sort((a, b) => a.time - b.time);
  }

  return autoDistributeLyrics(rows.join('\n'), normalizedDuration);
}

/**
 * Strips any existing LRC tags and evenly distributes non-empty lines across the track duration.
 */
export function autoDistributeLyrics(raw: string, duration: number): LyricLine[] {
  const cleanLines = raw
    .split(/\r?\n/)
    .map((line) => line.replace(LRC_TAG_REGEX, '').trim())
    .filter((line) => line.length > 0);

  if (cleanLines.length === 0) return [];

  const safeDuration = duration > 8 ? duration : 180;
  const introOffset = Math.min(4, safeDuration * 0.04);
  const outroBuffer = Math.min(6, safeDuration * 0.05);
  const usableSpan = Math.max(cleanLines.length * 2, safeDuration - introOffset - outroBuffer);
  const step = usableSpan / cleanLines.length;

  return cleanLines.map((text, idx) => ({
    id: `auto-${idx}-${Math.round((introOffset + idx * step) * 100)}`,
    time: Number((introOffset + idx * step).toFixed(2)),
    text,
  }));
}

export function formatLyricsToLrc(lines: LyricLine[]): string {
  return lines.map((line) => `${formatLrcTag(line.time)} ${line.text}`).join('\n');
}

/**
 * Finds the active lyric line index for the given playback time using binary search.
 * Returns -1 if currentTime is before the first lyric line.
 */
export function findActiveLyricIndex(lines: LyricLine[], currentTime: number): number {
  if (lines.length === 0 || currentTime < lines[0].time) return -1;

  let lo = 0;
  let hi = lines.length - 1;
  let result = 0;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].time <= currentTime) {
      result = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return result;
}

/**
 * Splits a lyric line into compact constellation word/phrase tokens (max ~4 tokens per line).
 */
export function tokenizeLyricLine(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length <= 4) return words;

  const grouped: string[] = [];
  const targetGroups = 4;
  const chunkSize = Math.ceil(words.length / targetGroups);
  for (let i = 0; i < words.length; i += chunkSize) {
    grouped.push(words.slice(i, i + chunkSize).join(' '));
  }
  return grouped;
}
