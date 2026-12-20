import type { Playlist, Track } from '../types';
import { formatLyricsToLrc, parseLyricsInput } from '../utils/lyrics';

export const DEFAULT_COVER_PATH = '/src/assets/images/cover_midnight_orbit_1797759476864.jpg';

const DEFAULT_RAW_LRC = `[00:00.00] 짙은 밤의 궤도를 따라 바늘이 내려앉아
[00:06.50] 붉은 달빛 아래 작은 별들이 숨을 쉬어
[00:13.20] 가려진 화면 너머로 선율만 남아 흐르네
[00:20.40] 회전하는 침묵 끝에 너의 이름이 떠올라
[00:27.80] 끊어진 듯 이어진 가느다란 은빛 선들
[00:35.00] 서로 다른 호흡이 같은 리듬을 찾아가
[00:42.50] 멈춰 선 시간 위를 다시 천천히 돌려줘
[00:50.20] 낡은 바이닐 위로 새벽이 번져가고
[00:58.00] 멀어지는 목소리도 별자리처럼 엮여 있어
[01:06.40] 눈을 감으면 더 선명해지는 작은 파동`;

export const INITIAL_TRACKS: Track[] = [
  {
    id: 'track-mg5OWdP3DL8',
    youtubeId: 'mg5OWdP3DL8',
    title: 'Midnight Orbit',
    artist: 'YouTube Audio',
    duration: 214,
    coverUrl: DEFAULT_COVER_PATH,
    coverCropScale: 1.14,
    coverSource: 'demo',
    accentColor: '#E11D48',
    rawLyrics: DEFAULT_RAW_LRC,
    lyrics: parseLyricsInput(DEFAULT_RAW_LRC, 214),
  },
];

export const INITIAL_PLAYLISTS: Playlist[] = [
  {
    id: 'pl-my-vinyl',
    name: '내 플레이리스트',
    trackIds: [INITIAL_TRACKS[0].id],
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
];

export function createPlaceholderLyrics(title: string, duration = 200) {
  const lines = [
    `${title}`,
    '조용히 회전하는 레코드 위의 밤',
    '별자리처럼 이어지는 가사의 호흡',
    '가사 편집에서 LRC 또는 줄바꿈 가사를 붙여넣어 보세요',
    '곡 길이에 맞춰 자동으로 싱크가 분배됩니다',
  ];
  const raw = lines.join('\n');
  const parsed = parseLyricsInput(raw, duration);
  return {
    lyrics: parsed,
    rawLyrics: formatLyricsToLrc(parsed),
  };
}
