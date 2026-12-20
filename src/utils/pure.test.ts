import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractYouTubeId,
  formatTime,
  parseTimeString,
  pickSafeThumbnail,
} from './youtube';
import {
  autoDistributeLyrics,
  findActiveLyricIndex,
  formatLyricsToLrc,
  parseLyricsInput,
  tokenizeLyricLine,
} from './lyrics';
import {
  addTrackToPlaylist,
  createPlaylist,
  deletePlaylist,
  getNextTrackIndex,
  getPrevTrackIndex,
  moveTrackInPlaylist,
  removeTrackFromPlaylist,
  renamePlaylist,
  reorderTracks,
} from './playlist';
import { nextVinylPhase, shouldTonearmEngage } from './vinylMachine';
import { recordListenedTrack, removeListenedTrack } from './history';
import {
  cleanTrackTitleForAlbumSearch,
  isSafeImageUrl,
  parseIsoDurationSeconds,
  scoreAlbumCandidate,
  upgradeItunesArtworkUrl,
} from './albumCover';

test('extractYouTubeId handles raw IDs, watch URLs, short URLs, embed, and rejects invalid', () => {
  assert.equal(extractYouTubeId('mg5OWdP3DL8'), 'mg5OWdP3DL8');
  assert.equal(
    extractYouTubeId('https://www.youtube.com/watch?v=mg5OWdP3DL8&t=32s'),
    'mg5OWdP3DL8'
  );
  assert.equal(extractYouTubeId('https://youtu.be/mg5OWdP3DL8'), 'mg5OWdP3DL8');
  assert.equal(extractYouTubeId('https://www.youtube.com/embed/mg5OWdP3DL8'), 'mg5OWdP3DL8');
  assert.equal(extractYouTubeId('https://music.youtube.com/watch?v=mg5OWdP3DL8'), 'mg5OWdP3DL8');
  assert.equal(extractYouTubeId('https://www.youtube.com/shorts/mg5OWdP3DL8'), 'mg5OWdP3DL8');
  assert.equal(extractYouTubeId('not a url'), null);
  assert.equal(extractYouTubeId(''), null);
});

test('formatTime and parseTimeString round-trip accurately', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(75.8), '01:15');
  assert.equal(formatTime(-5), '00:00');
  assert.equal(parseTimeString('01:15.50'), 75.5);
  assert.equal(parseTimeString('02:65'), null);
  assert.equal(parseTimeString('bad'), null);
});

test('pickSafeThumbnail obeys high -> medium -> default -> fallback order', () => {
  assert.equal(
    pickSafeThumbnail({ high: { url: 'h' }, medium: { url: 'm' }, default: { url: 'd' } }, 'f'),
    'h'
  );
  assert.equal(pickSafeThumbnail({ medium: { url: 'm' }, default: { url: 'd' } }, 'f'), 'm');
  assert.equal(pickSafeThumbnail({ default: { url: 'd' } }, 'f'), 'd');
  assert.equal(pickSafeThumbnail(undefined, 'f'), 'f');
});

test('parseLyricsInput parses LRC timestamps sorted chronologically', () => {
  const raw = '[00:12.50] 둘째 줄\n[00:02.00] 첫째 줄\n[00:25.00] 셋째 줄';
  const parsed = parseLyricsInput(raw, 120);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].text, '첫째 줄');
  assert.equal(parsed[0].time, 2);
  assert.equal(parsed[1].text, '둘째 줄');
  assert.equal(parsed[1].time, 12.5);
  assert.equal(parsed[2].text, '셋째 줄');
  assert.ok(formatLyricsToLrc(parsed).includes('[00:12.50] 둘째 줄'));
});

test('autoDistributeLyrics spreads plain lines cleanly inside track duration', () => {
  const distributed = autoDistributeLyrics('Line A\n\nLine B\nLine C\nLine D', 100);
  assert.equal(distributed.length, 4);
  assert.ok(distributed[0].time >= 0);
  assert.ok(distributed[3].time < 100);
  assert.ok(distributed[0].time < distributed[1].time);
  assert.ok(distributed[1].time < distributed[2].time);
  assert.ok(distributed[2].time < distributed[3].time);
});

test('findActiveLyricIndex handles boundaries with binary search', () => {
  const lines = [
    { id: '1', time: 5, text: 'a' },
    { id: '2', time: 15, text: 'b' },
    { id: '3', time: 30, text: 'c' },
  ];
  assert.equal(findActiveLyricIndex(lines, 0), -1);
  assert.equal(findActiveLyricIndex(lines, 5), 0);
  assert.equal(findActiveLyricIndex(lines, 14.9), 0);
  assert.equal(findActiveLyricIndex(lines, 15), 1);
  assert.equal(findActiveLyricIndex(lines, 99), 2);
  assert.equal(findActiveLyricIndex([], 10), -1);
});

test('tokenizeLyricLine keeps constellation node labels compact', () => {
  assert.deepEqual(tokenizeLyricLine('밤의 별빛'), ['밤의', '별빛']);
  const many = tokenizeLyricLine('one two three four five six seven');
  assert.ok(many.length <= 4);
  assert.equal(many.join(' '), 'one two three four five six seven');
});

test('playlist CRUD and reorder work immutably', () => {
  const { playlists: withNew, created } = createPlaylist([], '새 플리', ['a', 'b']);
  assert.equal(withNew.length, 1);
  assert.equal(created.name, '새 플리');

  const added = addTrackToPlaylist(withNew, created.id, 'c');
  assert.deepEqual(added[0].trackIds, ['a', 'b', 'c']);
  // Duplicate add is ignored
  assert.deepEqual(addTrackToPlaylist(added, created.id, 'b')[0].trackIds, ['a', 'b', 'c']);

  const moved = moveTrackInPlaylist(added, created.id, 2, 'up');
  assert.deepEqual(moved[0].trackIds, ['a', 'c', 'b']);

  const renamed = renamePlaylist(moved, created.id, '야간 감상');
  assert.equal(renamed[0].name, '야간 감상');

  const removed = removeTrackFromPlaylist(renamed, created.id, 'c');
  assert.deepEqual(removed[0].trackIds, ['a', 'b']);

  assert.deepEqual(reorderTracks(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);

  // Last remaining playlist cannot be deleted
  assert.equal(deletePlaylist(removed, created.id).length, 1);
  const { playlists: two } = createPlaylist(removed, '둘째');
  assert.equal(deletePlaylist(two, created.id).length, 1);
});

test('queue navigation handles repeat and shuffle', () => {
  assert.equal(getNextTrackIndex(2, 3, 'off', false), -1);
  assert.equal(getNextTrackIndex(2, 3, 'all', false), 0);
  assert.equal(getNextTrackIndex(1, 3, 'one', false), 1);
  const shuffled = getNextTrackIndex(1, 3, 'off', true, () => 0.9);
  assert.notEqual(shuffled, 1);
  assert.equal(getPrevTrackIndex(0, 3, 'all'), 2);
  assert.equal(getPrevTrackIndex(0, 3, 'off'), 0);
});

test('vinyl 3-stage state machine avoids overlap and manages tonearm', () => {
  assert.equal(nextVinylPhase('idle', { type: 'PLAY' }), 'ejecting');
  assert.equal(nextVinylPhase('ejecting', { type: 'PLAY' }), 'ejecting');
  assert.equal(nextVinylPhase('ejecting', { type: 'EJECT_COMPLETE' }), 'spinning');
  assert.equal(nextVinylPhase('spinning', { type: 'PAUSE' }), 'idle');
  assert.equal(nextVinylPhase('ejecting', { type: 'PAUSE' }), 'idle');
  assert.equal(nextVinylPhase('spinning', { type: 'TRACK_CHANGE' }), 'idle');
  assert.equal(shouldTonearmEngage('spinning', true), true);
  assert.equal(shouldTonearmEngage('spinning', false), false);
  assert.equal(shouldTonearmEngage('ejecting', true), false);
});

test('cleanTrackTitleForAlbumSearch strips MV/lyrics noise and splits artist - title', () => {
  const res = cleanTrackTitleForAlbumSearch('[MV] IU - 밤편지 (Official Video) 4K', '1theK');
  assert.equal(res.artist, 'IU');
  assert.equal(res.title, '밤편지');
  assert.equal(res.query, 'IU 밤편지');

  const topic = cleanTrackTitleForAlbumSearch('Midnight City (Lyrics)', 'M83 - Topic');
  assert.equal(topic.artist, 'M83');
  assert.equal(topic.title, 'Midnight City');
});

test('upgradeItunesArtworkUrl upgrades square cover resolution and rejects untrusted hosts', () => {
  assert.equal(
    upgradeItunesArtworkUrl('http://is1-ssl.mzstatic.com/image/thumb/100x100bb.jpg', 600),
    'https://is1-ssl.mzstatic.com/image/thumb/600x600bb.jpg'
  );
  assert.equal(upgradeItunesArtworkUrl('https://evil.example.com/100x100bb.jpg', 600), null);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('https://is1-ssl.mzstatic.com/image/a.jpg'), true);
});

test('parseIsoDurationSeconds converts YouTube ISO 8601 durations accurately', () => {
  assert.equal(parseIsoDurationSeconds('PT3M42S'), 222);
  assert.equal(parseIsoDurationSeconds('PT1H2M5S'), 3725);
  assert.equal(parseIsoDurationSeconds('PT45S'), 45);
  assert.equal(parseIsoDurationSeconds(undefined), 0);
});

test('scoreAlbumCandidate prefers exact official release over karaoke cover', () => {
  const official = {
    id: '1',
    coverUrl: 'https://is1-ssl.mzstatic.com/a.jpg',
    title: '밤편지',
    artist: 'IU',
    album: 'Palette',
    source: 'itunes' as const,
  };
  const karaoke = {
    id: '2',
    coverUrl: 'https://is1-ssl.mzstatic.com/b.jpg',
    title: '밤편지 (Karaoke Version)',
    artist: 'Karaoke Band',
    album: 'Instrumental Hits',
    source: 'itunes' as const,
  };
  assert.ok(
    scoreAlbumCandidate(official, '밤편지', 'IU') > scoreAlbumCandidate(karaoke, '밤편지', 'IU')
  );
});

test('recordListenedTrack deduplicates, promotes latest, caps size, and removes cleanly', () => {
  const step1 = recordListenedTrack([], 'a');
  const step2 = recordListenedTrack(step1, 'b');
  const step3 = recordListenedTrack(step2, 'a');
  assert.deepEqual(step3, ['a', 'b']);

  const capped = recordListenedTrack(['x', 'y', 'z'], 'w', 3);
  assert.deepEqual(capped, ['w', 'x', 'y']);

  assert.deepEqual(removeListenedTrack(step3, 'a'), ['b']);
  assert.deepEqual(removeListenedTrack(step3, 'missing'), ['a', 'b']);
});
