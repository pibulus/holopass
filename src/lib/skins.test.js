import { describe, expect, it } from 'vitest';
import {
	selectSkin,
	selectNamedSkin,
	shuffleSkinSeed,
	NAMED_SKINS,
	SKIN_AXES
} from './skins.js';

describe('skin selection', () => {
	it('is deterministic for the same seed', () => {
		expect(selectSkin('ada')).toEqual(selectSkin('ada'));
	});

	it('resolves one valid option per axis from any seed', () => {
		const { choices } = selectSkin('grace-hopper');
		expect(Object.keys(SKIN_AXES.holo)).toContain(choices.holo);
		expect(Object.keys(SKIN_AXES.frame)).toContain(choices.frame);
		expect(Object.keys(SKIN_AXES.texture)).toContain(choices.texture);
		expect(Object.keys(SKIN_AXES.type)).toContain(choices.type);
		expect(SKIN_AXES.avatar).toContain(choices.avatar);
	});

	it('produces a CSS var string + avatar style', () => {
		const skin = selectSkin('ada');
		expect(skin.varString).toContain('--holo-');
		expect(skin.varString).toContain('--f-');
		expect(skin.varString).toContain('--tx-');
		expect(skin.varString).toContain('--t-');
		expect(SKIN_AXES.avatar).toContain(skin.avatarStyle);
	});

	it('falls back to a calm default for an empty seed', () => {
		const skin = selectSkin('');
		expect(skin.name).toBe('pending');
		expect(skin.palette.name).toBe('Pending');
	});

	it('different seeds produce varied coordinates (real entropy)', () => {
		const labels = new Set(
			Array.from({ length: 20 }, (_, i) => {
				const c = selectSkin(`member-${i}`).choices;
				return `${c.holo}/${c.frame}/${c.texture}/${c.type}`;
			})
		);
		expect(labels.size).toBeGreaterThan(4);
	});

	it('resolves every named preset to its exact choices', () => {
		for (const name of Object.keys(NAMED_SKINS)) {
			const skin = selectNamedSkin(name, 'ada');
			expect(skin.choices).toEqual(NAMED_SKINS[name]);
		}
	});

	it('caps dodging holos on white-ink palettes so they do not blow out', () => {
		for (let i = 0; i < 4000; i += 1) {
			const skin = selectSkin(`seed-${i}`);
			const blend = skin.vars['--holo-blend'];
			if (skin.palette.ink === '#ffffff' && (blend === 'color-dodge' || blend === 'screen')) {
				expect(Number(skin.vars['--holo-rest'])).toBeLessThanOrEqual(0.26);
				return;
			}
		}
	});

	it('shuffleSkinSeed is reproducible and varies palette + choices across seeds', () => {
		expect(shuffleSkinSeed(7)).toEqual(shuffleSkinSeed(7));
		const palettes = new Set(Array.from({ length: 20 }, (_, i) => shuffleSkinSeed(i).palette.name));
		expect(palettes.size).toBeGreaterThan(3);
	});
});
