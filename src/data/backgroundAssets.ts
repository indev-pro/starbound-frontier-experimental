/**
 * Central Background Image Template
 * ---------------------------------
 * All background images (except the procedural Galaxy Map) are pulled from:
 *   src/assets/images/backgrounds/  (or src/assets/image/backgrounds/)
 *
 * To pick or swap a background for any screen, change the filename string
 * in `BACKGROUND_TEMPLATE` below (or drop a file matching the default name
 * with .png, .jpg, .jpeg, or .webp into the backgrounds folder).
 *
 * Available files currently in backgrounds/:
 * - bank_bg.png
 * - casino_empty_table.jpg
 * - casino_game_table.jpg
 * - shipyard_bg.png
 * - spaceport_bg.png
 * - spaceport_concourse.jpg
 * - title_screen.png
 * - title_starport_vista.jpg
 * - new_game_bg.jpg
 */

const globPlural = import.meta.glob<string>(
  '../assets/images/backgrounds/*.{png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}',
  { eager: true, import: 'default' }
);

const globSingular = import.meta.glob<string>(
  '../assets/image/backgrounds/*.{png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}',
  { eager: true, import: 'default' }
);

const exactFileMap = new Map<string, string>();
const stemFileMap = new Map<string, string>();

for (const [fullPath, url] of [...Object.entries(globPlural), ...Object.entries(globSingular)]) {
  const fileName = fullPath.split('/').pop();
  if (!fileName || !url) continue;
  const lower = fileName.toLowerCase();
  const stem = lower.replace(/\.[^.]+$/, '');
  exactFileMap.set(lower, url);
  if (!stemFileMap.has(stem)) {
    stemFileMap.set(stem, url);
  }
}

export const AVAILABLE_BACKGROUNDS: Record<string, string> = Object.fromEntries(
  exactFileMap.entries()
);

/**
 * Pick which background filename from `assets/images/backgrounds/` is used
 * for each screen or modal backdrop. Leave a filename matching an unadded file
 * (or '') to keep a solid #0E0E10 backdrop until you add/select an image.
 */
export const BACKGROUND_TEMPLATE = {
  titleScreen: 'title_screen.png',
  spaceport: 'spaceport_bg.png',
  shipyard: 'shipyard_bg.png',
  bank: 'bank_bg.png',
  contracts: 'contracts_bg.png',
  casino: 'casino_bg.png',
  blackMarket: 'black_market_bg.png',
  market: 'market_bg.png',
  encounter: 'encounter_bg.png',
  dockingDenied: 'docking_denied_bg.png',
  casinoEmptyTable: 'casino_empty_table.jpg',
  casinoGameTable: 'casino_game_table.jpg',
  NewGame: 'new_game_bg.jpg',
} as const satisfies Record<string, string>;

export type BackgroundSlot = keyof typeof BACKGROUND_TEMPLATE;

export function resolveBackgroundUrl(fileNameOrStem: string): string | undefined {
  const trimmed = fileNameOrStem.trim().toLowerCase();
  if (!trimmed) return undefined;
  const exact = exactFileMap.get(trimmed);
  if (exact) return exact;
  const stem = trimmed.replace(/\.[^.]+$/, '');
  return stemFileMap.get(stem);
}

export function getBackgroundUrl(slot: BackgroundSlot): string | undefined {
  return resolveBackgroundUrl(BACKGROUND_TEMPLATE[slot]);
}

export const BACKGROUNDS: Record<BackgroundSlot, string | undefined> = {
  titleScreen: getBackgroundUrl('titleScreen'),
  spaceport: getBackgroundUrl('spaceport'),
  shipyard: getBackgroundUrl('shipyard'),
  bank: getBackgroundUrl('bank'),
  contracts: getBackgroundUrl('contracts'),
  casino: getBackgroundUrl('casino'),
  blackMarket: getBackgroundUrl('blackMarket'),
  market: getBackgroundUrl('market'),
  encounter: getBackgroundUrl('encounter'),
  dockingDenied: getBackgroundUrl('dockingDenied'),
  casinoEmptyTable: getBackgroundUrl('casinoEmptyTable'),
  casinoGameTable: getBackgroundUrl('casinoGameTable'),
  NewGame: getBackgroundUrl('NewGame'),
}
  
