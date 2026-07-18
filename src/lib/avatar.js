/**
 * Avatar — deterministic cute avatar from a seed.
 *
 * Uses DiceBear (offline SVG, no network requests). Each card gets a unique
 * face from its seed. Renders to a data-URI so it drops straight into an
 * <img src> — note a strict CSP must allow `img-src data:` for it to show.
 */

import { createAvatar } from '@dicebear/core';
import { funEmoji, thumbs, adventurer, bottts } from '@dicebear/collection';

const COLLECTIONS = { funEmoji, thumbs, adventurer, bottts };

export const AVATAR_STYLES = Object.keys(COLLECTIONS);

/**
 * Build a DiceBear avatar data-URI.
 * @param {string} seed - stable seed
 * @param {string} style - collection key (funEmoji|thumbs|adventurer|bottts)
 * @returns {string} data:image/svg+xml URI, or '' if generation fails
 */
export function buildAvatar(seed, style = 'thumbs') {
	const collection = COLLECTIONS[style] || thumbs;
	try {
		return createAvatar(collection, {
			seed: seed || 'holopass',
			radius: 50,
			scale: 92,
			backgroundType: ['solid'],
			backgroundColor: ['transparent']
		}).toDataUri();
	} catch (error) {
		console.warn('HoloPass avatar generation failed:', error);
		return '';
	}
}
