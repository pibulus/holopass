/**
 * holopass — lush, pointer-tracked holofoil cards for the web.
 *
 * @example
 *   import { HoloCard } from 'holopass';
 *   <HoloCard seed="ada@lovelace.dev" name="Ada Lovelace" id="HP-0001" />
 */

export { default as HoloCard } from './HoloCard.svelte';

// Engine — for building your own card UI or previewing the skin space.
export {
	selectSkin,
	selectNamedSkin,
	shuffleSkinSeed,
	SKIN_AXES,
	NAMED_SKINS
} from './skins.js';

export {
	selectPalette,
	PALETTES,
	PLACEHOLDER_PALETTE,
	hashString,
	hexToRgba,
	mixHex
} from './palettes.js';

export { buildAvatar, AVATAR_STYLES } from './avatar.js';
