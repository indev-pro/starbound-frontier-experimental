/**
 * Central Item Image Registry
 * ---------------------------
 * All item images (market commodities, manufacturing inputs, and manufacturing outputs)
 * are pulled from:
 *   src/assets/images/items/  (or src/assets/image/items/)
 *
 * Supported formats: .png, .jpg, .jpeg, .webp (matched by exact filename or stem).
 * To swap or assign an image for any item, drop the matching file into
 * `src/assets/images/items/` or update `ITEM_IMAGE_TEMPLATE` below.
 */

const globPlural = import.meta.glob<string>(
  '../assets/images/items/*.{png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}',
  { eager: true, import: 'default' }
);

const globSingular = import.meta.glob<string>(
  '../assets/image/items/*.{png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}',
  { eager: true, import: 'default' }
);

const exactFileMap = new Map<string, string>();
const stemFileMap = new Map<string, string>();

for (const [fullPath, url] of [
  ...Object.entries(globPlural),
  ...Object.entries(globSingular),
]) {
  const fileName = fullPath.split('/').pop();
  if (!fileName || !url) continue;
  const lower = fileName.toLowerCase();
  const stem = lower.replace(/\.[^.]+$/, '');
  exactFileMap.set(lower, url);
  if (!stemFileMap.has(stem)) {
    stemFileMap.set(stem, url);
  }
}

export const AVAILABLE_ITEM_IMAGES: Record<string, string> = Object.fromEntries(
  exactFileMap.entries()
);

/**
 * Filename template for every commodity (market & manufacturing input) and
 * manufacturing output inside `src/assets/images/items/`.
 */
export const ITEM_IMAGE_TEMPLATE = {
  // Market Commodities & Manufacturing Inputs
  water_ice: 'water_ice.jpg',
  raw_ore: 'raw_ore.jpg',
  silicates: 'silicates.jpg',
  deuterium: 'deuterium.jpg',
  titanium_ore: 'titanium_ore.jpg',
  resonant_crystal: 'resonant_crystal.jpg',
  helium3: 'helium3.jpg',
  grain_rations: 'grain_rations.jpg',
  synth_protein: 'synth_protein.jpg',
  textiles: 'textiles.jpg',
  spices_lux: 'spices_lux.jpg',
  alloy_plates: 'alloy_plates.jpg',
  polymers: 'polymers.jpg',
  fuel_cells: 'fuel_cells.jpg',
  cryo_coolant: 'cryo_coolant.jpg',
  machinery: 'machinery.jpg',
  robotics: 'robotics.jpg',
  microchips: 'microchips.jpg',
  medkits: 'medkits.jpg',
  quantum_cores: 'quantum_cores.jpg',
  neural_stims: 'neural_stims.jpg',
  // Manufacturing Outputs (checks recipe filename first, then output commodity)
  mfg_alloy_plates: 'mfg_alloy_plates.jpg',
  mfg_titanium_alloys: 'mfg_titanium_alloys.jpg',
  mfg_polymers: 'mfg_polymers.jpg',
  mfg_fuel_cells: 'mfg_fuel_cells.jpg',
  mfg_fusion_cells: 'mfg_fusion_cells.jpg',
  mfg_cryo_coolant: 'mfg_cryo_coolant.jpg',
  mfg_microchips: 'mfg_microchips.jpg',
  mfg_photonic_chips: 'mfg_photonic_chips.jpg',
  mfg_medkits: 'mfg_medkits.jpg',
  mfg_mining_rigs: 'mfg_mining_rigs.jpg',
  mfg_cargo_drones: 'mfg_cargo_drones.jpg',
  mfg_quantum_cores: 'mfg_quantum_cores.jpg',
  mfg_resonant_cores: 'mfg_resonant_cores.jpg',
} as const satisfies Record<string, string>;

export type ItemImageSlot = keyof typeof ITEM_IMAGE_TEMPLATE;

export function resolveItemImageUrl(fileNameOrStem: string): string | undefined {
  const trimmed = fileNameOrStem.trim().toLowerCase();
  if (!trimmed) return undefined;
  const exact = exactFileMap.get(trimmed);
  if (exact) return exact;
  const stem = trimmed.replace(/\.[^.]+$/, '');
  return stemFileMap.get(stem);
}

export function getItemImageUrl(itemId: string): string | undefined {
  const configured =
    ITEM_IMAGE_TEMPLATE[itemId as ItemImageSlot] ?? itemId;
  return (
    resolveItemImageUrl(configured) ??
    resolveItemImageUrl(itemId) ??
    resolveItemImageUrl(`mfg_${itemId}`)
  );
}

export function getOutputItemImageUrl(
  recipeId: string,
  outputId: string
): string | undefined {
  const configuredRecipe = ITEM_IMAGE_TEMPLATE[recipeId as ItemImageSlot];
  if (configuredRecipe) {
    const resolvedRecipe = resolveItemImageUrl(configuredRecipe);
    if (resolvedRecipe) return resolvedRecipe;
  }
  return resolveItemImageUrl(recipeId) ?? getItemImageUrl(outputId);
}
