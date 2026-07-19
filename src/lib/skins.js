/**
 * Skins — a modular, orthogonal theming system for a holo card.
 *
 * The card aesthetic is decomposed into independent AXES. Each axis is a small
 * list of options, and every option is just a bag of CSS custom properties
 * (plus, for the avatar axis, a DiceBear collection key). The component spreads
 * the resolved vars into its inline style and the CSS reacts — no per-skin
 * markup branches.
 *
 * A "skin" is one coordinate in this space: one option chosen per axis. Because
 * the axes are independent, a handful of small definitions multiply into
 * thousands of combinations. Each card gets a deterministic coordinate from its
 * seed (full shuffle per axis → every card one-of-a-kind).
 *
 * Named presets (vibrant, neonBrut, hacker, unicorn) are curated coordinates
 * used as anchors / previews. `shuffleSkinSeed()` makes a reproducible random.
 *
 * To add design entropy: add an option to any axis. Every other axis recombines
 * with it for free.
 */

import { selectPalette, PALETTES, hashString } from './palettes.js';

/* ===================================================================
   AXIS: HOLO — the foil technique. Drives the .holofoil layer via vars.
   --holo-angle / --holo-size / --holo-blend / --holo-filter
   --holo-rest / --holo-bloom (opacity floor + pointer gain)
   --holo-c1..c6 (the six spectral stops)
   =================================================================== */
const SPECTRAL = {
	'--holo-c1': 'hsl(320, 100%, 70%)',
	'--holo-c2': 'hsl(30, 100%, 65%)',
	'--holo-c3': 'hsl(58, 100%, 65%)',
	'--holo-c4': 'hsl(160, 100%, 55%)',
	'--holo-c5': 'hsl(205, 100%, 65%)',
	'--holo-c6': 'hsl(270, 100%, 72%)'
};

const HOLO = {
	rainbow: {
		...SPECTRAL,
		'--holo-angle': '110deg',
		'--holo-size': '400% 400%',
		'--holo-blend': 'color-dodge',
		'--holo-filter': 'brightness(0.95) contrast(1.45) saturate(1.7)',
		'--holo-rest': '0.4',
		'--holo-bloom': '0.55'
	},
	oily: {
		'--holo-c1': 'hsl(150, 90%, 55%)',
		'--holo-c2': 'hsl(180, 90%, 55%)',
		'--holo-c3': 'hsl(280, 80%, 60%)',
		'--holo-c4': 'hsl(120, 90%, 50%)',
		'--holo-c5': 'hsl(200, 90%, 55%)',
		'--holo-c6': 'hsl(300, 80%, 58%)',
		'--holo-angle': '125deg',
		'--holo-size': '260% 260%',
		'--holo-blend': 'color-dodge',
		'--holo-filter': 'brightness(0.85) contrast(1.7) saturate(1.5) hue-rotate(0deg)',
		'--holo-rest': '0.34',
		'--holo-bloom': '0.5'
	},
	pearl: {
		'--holo-c1': 'hsl(320, 60%, 88%)',
		'--holo-c2': 'hsl(40, 60%, 88%)',
		'--holo-c3': 'hsl(160, 50%, 88%)',
		'--holo-c4': 'hsl(200, 60%, 90%)',
		'--holo-c5': 'hsl(270, 55%, 90%)',
		'--holo-c6': 'hsl(330, 55%, 90%)',
		'--holo-angle': '105deg',
		'--holo-size': '320% 320%',
		'--holo-blend': 'soft-light',
		'--holo-filter': 'brightness(1.08) contrast(1.05) saturate(1.1)',
		'--holo-rest': '0.18',
		'--holo-bloom': '0.34'
	},
	prismatic: {
		...SPECTRAL,
		'--holo-angle': '135deg',
		'--holo-size': '500% 500%',
		'--holo-blend': 'screen',
		'--holo-filter': 'brightness(1.0) contrast(1.5) saturate(1.8)',
		'--holo-rest': '0.22',
		'--holo-bloom': '0.5'
	},
	// Deep-space spectral wash, tuned dark + desaturated so the .holo-texture
	// starfield (see TEXTURE.stars) reads as light punching through nebula
	// rather than glitter on top of a rainbow. Adapted from pokemon-cards-css's
	// "cosmos" rarity (color-burn'd starfield PNG + repeating spectral stripe).
	galaxy: {
		'--holo-c1': 'hsl(53, 65%, 55%)',
		'--holo-c2': 'hsl(93, 56%, 45%)',
		'--holo-c3': 'hsl(176, 54%, 44%)',
		'--holo-c4': 'hsl(228, 59%, 50%)',
		'--holo-c5': 'hsl(283, 60%, 50%)',
		'--holo-c6': 'hsl(326, 59%, 46%)',
		'--holo-angle': '82deg',
		'--holo-size': '360% 360%',
		'--holo-blend': 'color-burn',
		'--holo-filter': 'brightness(1.05) contrast(1.3) saturate(0.85)',
		'--holo-rest': '0.3',
		'--holo-bloom': '0.46'
	},
	// The "amazing rare" sunpillar swirl — same six spectral stops as rainbow,
	// but a steeper angle + saturation-blend so the pillars twist and cross
	// instead of sweeping in parallel bands.
	swirl: {
		...SPECTRAL,
		'--holo-angle': '48deg',
		'--holo-size': '420% 820%',
		'--holo-blend': 'saturation',
		'--holo-filter': 'brightness(0.9) contrast(1.6) saturate(1.9)',
		'--holo-rest': '0.3',
		'--holo-bloom': '0.5'
	}
};

/* ===================================================================
   AXIS: FRAME — border, radius, shadow shape. Drives .holo-card.
   --f-substrate paints a tint under the content (dark for terminal so it
   reads dark on any palette). --f-filter is applied to the tilting card so
   a drop-shadow (chunky's toy shadow) follows the 3D tilt.
   =================================================================== */
const FRAME = {
	chunky: {
		'--f-radius': '1.55rem',
		'--f-border': '3px solid rgba(0, 0, 0, 0.78)',
		'--f-shadow': '0 18px 40px var(--f-glow-38)',
		'--f-filter': 'drop-shadow(7px 7px 0 rgba(0, 0, 0, 0.65))',
		'--f-substrate': 'transparent',
		'--f-ink-shift': '0'
	},
	soft: {
		'--f-radius': '1.55rem',
		'--f-border': '2px solid rgba(255, 255, 255, 0.38)',
		'--f-shadow':
			'0 24px 48px var(--f-glow-38), 0 8px 18px var(--f-glow-20), 0 3px 0 rgba(255, 255, 255, 0.22) inset',
		'--f-filter': 'none',
		'--f-substrate': 'transparent',
		'--f-ink-shift': '0'
	},
	hairline: {
		'--f-radius': '1.1rem',
		'--f-border': '1px solid rgba(255, 255, 255, 0.55)',
		'--f-shadow': '0 16px 40px var(--f-glow-20), 0 2px 10px rgba(0, 0, 0, 0.06)',
		'--f-filter': 'none',
		'--f-substrate': 'rgba(255, 255, 255, 0.22)',
		'--f-ink-shift': '0'
	},
	terminal: {
		'--f-radius': '0.5rem',
		'--f-border': '1px solid var(--p-accent)',
		'--f-shadow':
			'0 0 0 1px rgba(0, 0, 0, 0.6), 0 0 22px var(--f-glow-38), 0 18px 40px rgba(0, 0, 0, 0.55)',
		'--f-filter': 'none',
		'--f-substrate': 'rgba(8, 10, 16, 0.86)',
		'--f-ink-shift': '1'
	}
};

/* ===================================================================
   AXIS: TEXTURE — surface overlay. Drives the .holo-texture layer.
   =================================================================== */
const TEXTURE = {
	none: {
		'--tx-image': 'none',
		'--tx-size': 'auto',
		'--tx-blend': 'normal',
		'--tx-opacity': '0'
	},
	scanlines: {
		'--tx-image':
			'repeating-linear-gradient(0deg, rgba(0,0,0,0.0) 0px, rgba(0,0,0,0.22) 1px, rgba(0,0,0,0.0) 3px)',
		'--tx-size': '100% 3px',
		'--tx-blend': 'multiply',
		'--tx-opacity': '0.5'
	},
	grain: {
		'--tx-image': 'repeating-conic-gradient(rgba(255,255,255,0.05) 0% 25%, rgba(0,0,0,0.05) 0% 50%)',
		'--tx-size': '4px 4px',
		'--tx-blend': 'overlay',
		'--tx-opacity': '0.4'
	},
	halftone: {
		'--tx-image': 'radial-gradient(rgba(0,0,0,0.18) 22%, transparent 23%)',
		'--tx-size': '7px 7px',
		'--tx-blend': 'multiply',
		'--tx-opacity': '0.4'
	},
	sparkle: {
		'--tx-image':
			'radial-gradient(rgba(255,255,255,0.9) 9%, transparent 10%), radial-gradient(rgba(255,255,255,0.7) 7%, transparent 8%)',
		'--tx-size': '26px 26px, 17px 17px',
		'--tx-blend': 'screen',
		'--tx-opacity': '0.5'
	},
	// Pure-CSS starfield — a stack of small/offset radial-gradient dots at
	// different tile sizes so the repeat doesn't read as a grid. Stands in for
	// pokemon-cards-css's cosmos PNG (no binary asset needed). Pairs with
	// HOLO.galaxy, but any holo can wear it.
	stars: {
		'--tx-image':
			'radial-gradient(rgba(255,255,255,0.95) 6%, transparent 7%), radial-gradient(rgba(255,255,255,0.8) 9%, transparent 10%), radial-gradient(rgba(255,255,255,0.6) 8%, transparent 9%), radial-gradient(rgba(255,255,255,0.9) 5%, transparent 6%)',
		'--tx-size': '3px 3px, 47px 47px, 31px 31px, 19px 19px',
		'--tx-blend': 'screen',
		'--tx-opacity': '0.6'
	}
};

/* ===================================================================
   AXIS: TYPE — font, casing, tracking. Drives card text.
   =================================================================== */
const TYPE = {
	display: {
		'--t-font': "'Poppins', system-ui, sans-serif",
		'--t-name-size': '1.56rem',
		'--t-name-weight': '900',
		'--t-transform': 'none',
		'--t-tracking': '0'
	},
	mono: {
		'--t-font': "'JetBrains Mono', ui-monospace, 'SFMono-Regular', monospace",
		'--t-name-size': '1.28rem',
		'--t-name-weight': '700',
		'--t-transform': 'uppercase',
		'--t-tracking': '0.04em'
	},
	airy: {
		'--t-font': "'Poppins', system-ui, sans-serif",
		'--t-name-size': '1.4rem',
		'--t-name-weight': '500',
		'--t-transform': 'none',
		'--t-tracking': '0.12em'
	}
};

/* AXIS: AVATAR — DiceBear collection key. */
const AVATAR = ['thumbs', 'adventurer', 'bottts', 'funEmoji'];

/* The axis registry. */
export const SKIN_AXES = { holo: HOLO, frame: FRAME, texture: TEXTURE, type: TYPE, avatar: AVATAR };

/* NAMED PRESETS — curated coordinates / anchors. */
export const NAMED_SKINS = {
	vibrant: { holo: 'rainbow', frame: 'soft', texture: 'sparkle', type: 'display', avatar: 'thumbs' },
	neonBrut: { holo: 'rainbow', frame: 'chunky', texture: 'halftone', type: 'display', avatar: 'thumbs' },
	hacker: { holo: 'oily', frame: 'terminal', texture: 'scanlines', type: 'mono', avatar: 'bottts' },
	unicorn: { holo: 'pearl', frame: 'hairline', texture: 'none', type: 'airy', avatar: 'adventurer' },
	nebula: { holo: 'galaxy', frame: 'terminal', texture: 'stars', type: 'mono', avatar: 'bottts' }
};

const AXIS_KEYS = {
	holo: Object.keys(HOLO),
	frame: Object.keys(FRAME),
	texture: Object.keys(TEXTURE),
	type: Object.keys(TYPE),
	avatar: AVATAR
};

// Resolve a {holo, frame, texture, type} choice-map into a flat var object.
function resolveVars(choices) {
	const vars = {};
	Object.assign(vars, HOLO[choices.holo] || HOLO.rainbow);
	Object.assign(vars, FRAME[choices.frame] || FRAME.soft);
	Object.assign(vars, TEXTURE[choices.texture] || TEXTURE.sparkle);
	Object.assign(vars, TYPE[choices.type] || TYPE.display);
	return vars;
}

/**
 * Deterministically pick a full skin coordinate from any seed string.
 * Each axis hashes the seed with a distinct salt so they shuffle independently.
 *
 * @returns {{ name, palette, choices, vars, avatarStyle, varString }}
 */
export function selectSkin(seed) {
	const s = typeof seed === 'string' && seed.trim() ? seed.trim() : '';
	const palette = selectPalette(s);

	if (!s) {
		// No seed → calm vibrant defaults.
		return finalize('pending', palette, NAMED_SKINS.vibrant);
	}

	const choices = {
		holo: AXIS_KEYS.holo[hashString(s, 1) % AXIS_KEYS.holo.length],
		frame: AXIS_KEYS.frame[hashString(s, 2) % AXIS_KEYS.frame.length],
		texture: AXIS_KEYS.texture[hashString(s, 3) % AXIS_KEYS.texture.length],
		type: AXIS_KEYS.type[hashString(s, 4) % AXIS_KEYS.type.length],
		avatar: AXIS_KEYS.avatar[hashString(s, 5) % AXIS_KEYS.avatar.length]
	};
	return finalize('shuffle', palette, choices);
}

/**
 * Resolve a named preset (e.g. 'hacker') against a seed for the palette.
 * Force a specific skin while keeping the palette tied to the seed.
 */
export function selectNamedSkin(name, seed) {
	const choices = NAMED_SKINS[name] || NAMED_SKINS.vibrant;
	return finalize(name, selectPalette(seed), choices);
}

/**
 * A fully reproducible random skin for shuffle/preview. `seed` (an integer)
 * deterministically walks the space — no Math.random, so it's SSR-safe.
 */
export function shuffleSkinSeed(seed = 0) {
	const pick = (arr, salt) => arr[Math.abs((seed * 2654435761 + salt * 40503) >>> 0) % arr.length];
	const choices = {
		holo: pick(AXIS_KEYS.holo, 1),
		frame: pick(AXIS_KEYS.frame, 2),
		texture: pick(AXIS_KEYS.texture, 3),
		type: pick(AXIS_KEYS.type, 4),
		avatar: pick(AXIS_KEYS.avatar, 5)
	};
	const palette = PALETTES[Math.abs((seed * 2654435761 + 37) >>> 0) % PALETTES.length];
	return finalize('shuffle', palette, choices);
}

// White-ink palettes sit on vivid gradients; the dodging holos (color-dodge /
// screen) blow those toward white and bury the text. Cap their intensity.
function guardHoloForInk(vars, palette) {
	if (palette.ink !== '#ffffff') return vars;
	const blend = vars['--holo-blend'];
	if (blend === 'color-dodge' || blend === 'screen') {
		return { ...vars, '--holo-rest': '0.24', '--holo-bloom': '0.36' };
	}
	return vars;
}

function finalize(name, palette, choices) {
	const vars = guardHoloForInk(resolveVars(choices), palette);
	const varString = Object.entries(vars)
		.map(([k, v]) => `${k}: ${v}`)
		.join('; ');
	return { name, palette, choices, vars, avatarStyle: choices.avatar, varString };
}
