import { describe, expect, it } from 'vitest';
import {
	PALETTES,
	PLACEHOLDER_PALETTE,
	selectPalette,
	hashString,
	hexToRgba,
	mixHex
} from './palettes.js';

describe('palette selection', () => {
	it('is deterministic for the same seed', () => {
		expect(selectPalette('ada')).toBe(selectPalette('ada'));
	});

	it('returns a real palette for any non-empty seed', () => {
		expect(PALETTES).toContain(selectPalette('ada'));
		expect(PALETTES).toContain(selectPalette('a-totally-different-seed'));
	});

	it('falls back to the placeholder for an empty seed', () => {
		expect(selectPalette('')).toBe(PLACEHOLDER_PALETTE);
		expect(selectPalette(undefined)).toBe(PLACEHOLDER_PALETTE);
	});

	it('spreads across multiple palettes over many seeds', () => {
		const names = new Set(
			Array.from({ length: 40 }, (_, i) => selectPalette(`seed-${i}`).name)
		);
		expect(names.size).toBeGreaterThan(3);
	});

	it('every palette has the fields the card needs', () => {
		for (const p of [...PALETTES, PLACEHOLDER_PALETTE]) {
			expect(Array.isArray(p.bg)).toBe(true);
			expect(p.bg.length).toBeGreaterThanOrEqual(2);
			expect(p.accent).toBeTruthy();
			expect(p.ink).toBeTruthy();
			expect(p.inkSoft).toBeTruthy();
			expect(p.glow).toBeTruthy();
		}
	});
});

describe('hashString', () => {
	it('is stable and unsigned', () => {
		expect(hashString('abc', 1)).toBe(hashString('abc', 1));
		expect(hashString('abc', 1)).toBeGreaterThanOrEqual(0);
	});

	it('varies with salt and with input', () => {
		expect(hashString('abc', 1)).not.toBe(hashString('abc', 2));
		expect(hashString('abc', 1)).not.toBe(hashString('abd', 1));
	});
});

describe('colour helpers', () => {
	it('hexToRgba converts hex with clamped alpha', () => {
		expect(hexToRgba('#ff6a88', 0.38)).toBe('rgba(255, 106, 136, 0.38)');
		expect(hexToRgba('#fff', 1)).toBe('rgba(255, 255, 255, 1)');
		expect(hexToRgba('#000000', 2)).toBe('rgba(0, 0, 0, 1)');
	});

	it('hexToRgba returns transparent on bad input', () => {
		expect(hexToRgba('garbage')).toBe('transparent');
		expect(hexToRgba(undefined)).toBe('transparent');
	});

	it('mixHex blends toward white by amount', () => {
		expect(mixHex('#000000', 0)).toBe('rgb(255, 255, 255)');
		expect(mixHex('#000000', 1)).toBe('rgb(0, 0, 0)');
	});

	it('mixHex returns input on bad hex', () => {
		expect(mixHex('nope', 0.5)).toBe('nope');
	});
});
