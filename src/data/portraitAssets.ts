export interface CaptainPortraitOption {
  id: string;
  label: string;
  src: string;
}

const bundledPortraits = import.meta.glob<string>(
  '../assets/images/portraits/*.{png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}',
  { eager: true, import: 'default' }
);

const bundledByStem = new Map<string, string>();
for (const [fullPath, url] of Object.entries(bundledPortraits)) {
  const fileName = fullPath.split('/').pop();
  if (!fileName || !url) continue;
  const stem = fileName.toLowerCase().replace(/\.[^.]+$/, '');
  if (!bundledByStem.has(stem)) {
    bundledByStem.set(stem, url);
  }
}

export const DEFAULT_CAPTAIN_PORTRAIT_SRC = '/images/portraits/captain_1.png';

export const CAPTAIN_PORTRAIT_OPTIONS: CaptainPortraitOption[] = [
  { id: 'captain_1', label: 'Vance', src: '/images/portraits/captain_1.png' },
  { id: 'captain_2', label: 'Kael', src: '/images/portraits/captain_2.png' },
  { id: 'captain_3', label: 'Lyra', src: '/images/portraits/captain_3.png' },
  { id: 'captain_4', label: 'Soren', src: '/images/portraits/captain_4.png' },
];

export function resolveCaptainPortraitSrc(
  portraitPath?: string
): string {
  const raw = (portraitPath || DEFAULT_CAPTAIN_PORTRAIT_SRC).trim();
  const fileName = raw.split('/').pop() ?? '';
  const stem = fileName.toLowerCase().replace(/\.[^.]+$/, '');
  return bundledByStem.get(stem) ?? raw;
}
