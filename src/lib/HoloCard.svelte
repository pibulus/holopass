<script>
	import { onMount } from 'svelte';
	import { hexToRgba, mixHex } from './palettes.js';
	import { buildAvatar } from './avatar.js';
	import { selectSkin, selectNamedSkin } from './skins.js';

	/**
	 * HoloCard — a lush, pointer-tracked holofoil card.
	 *
	 * Props:
	 *   seed     — any string; deterministically drives skin + palette + avatar.
	 *   kicker   — small label above the name (e.g. "Membership").
	 *   name     — the big title line.
	 *   label    — small label above the id (e.g. "ID").
	 *   id       — the mono id line.
	 *   tagline  — optional italic flavour line.
	 *   skin     — force a named skin: vibrant | neonBrut | hacker | unicorn.
	 *   avatar   — true to show the generated avatar chip (default true).
	 *
	 * Slots:
	 *   badge    — bottom-right area (put a QR, stamp, logo, anything here). If
	 *              empty, a small seal mark is shown.
	 */
	export let seed = '';
	export let kicker = '';
	export let name = '';
	export let label = '';
	export let id = '';
	export let tagline = '';
	export let skin = '';
	export let avatar = true;

	let cardEl;
	// Pointer-driven holofoil state (0-100 across the card face).
	let mouseX = 50;
	let mouseY = 50;
	let isHovered = false;

	// rAF throttle so we only touch the DOM once per frame while moving.
	let rafId = null;
	let pendingX = 50;
	let pendingY = 50;

	// Gyroscope (mobile tilt) state.
	let gyroSupported = false;
	let gyroEnabled = false;
	let removeGyroListener = null;
	// Honour prefers-reduced-motion: no parallax tilt, no gyroscope.
	let reducedMotion = false;

	const clamp = (value, min = 0, max = 100) => Math.min(max, Math.max(min, value));

	// --hovered drives the foil/glare bloom ceiling + the idle-drift stop. It
	// changes outside pointer moves (enter/leave, gyro), so write it reactively.
	$: if (cardEl) cardEl.style.setProperty('--hovered', isHovered || gyroEnabled ? '1' : '0');

	$: hasSeed = Boolean(typeof seed === 'string' && seed.trim());

	// Skin = one coordinate in the modular axis space (holo/frame/texture/type/
	// avatar) + palette. Deterministic from the seed, or forced via the skin prop.
	$: resolvedSkin = skin ? selectNamedSkin(skin, seed) : selectSkin(seed);
	$: palette = resolvedSkin.palette;
	$: avatarUri = avatar ? buildAvatar(seed || 'holopass', resolvedSkin.avatarStyle) : '';

	// Dark-substrate frames (terminal) force light ink so text stays legible.
	$: isDarkSubstrate = resolvedSkin.choices.frame === 'terminal';
	$: inkColor = isDarkSubstrate ? '#e8fff0' : palette.ink;
	$: inkSoftColor = isDarkSubstrate ? 'rgba(232, 255, 240, 0.66)' : palette.inkSoft;

	// Initials fallback for the avatar chip, derived from the name.
	$: initials = (name || '')
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((w) => w[0])
		.join('')
		.toUpperCase();

	// STATIC style: palette + skin vars. These change only when the seed / skin
	// changes, so they live on the inline style attribute. The per-frame pointer
	// vars are written directly to cardEl.style in commitPointer() to avoid
	// rebuilding this ~1kb string 60×/sec while the pointer moves.
	$: cardStyle = [
		`--p-bg-1: ${palette.bg[0]}`,
		`--p-bg-2: ${palette.bg[1]}`,
		`--p-bg-3: ${palette.bg[2] || palette.bg[1]}`,
		`--p-accent: ${palette.accent}`,
		`--p-ink: ${inkColor}`,
		`--p-ink-soft: ${inkSoftColor}`,
		`--p-glow: ${palette.glow}`,
		// Pre-mixed glow/accent alphas (rgba, no CSS color-mix dependency) so the
		// whole card renders correctly on older Safari/Chrome.
		`--p-glow-16: ${hexToRgba(palette.glow, 0.16)}`,
		`--p-glow-20: ${hexToRgba(palette.glow, 0.2)}`,
		`--p-glow-22: ${hexToRgba(palette.glow, 0.22)}`,
		`--p-glow-24: ${hexToRgba(palette.glow, 0.24)}`,
		`--p-glow-28: ${hexToRgba(palette.glow, 0.28)}`,
		`--p-glow-32: ${hexToRgba(palette.glow, 0.32)}`,
		`--p-glow-38: ${hexToRgba(palette.glow, 0.38)}`,
		`--p-accent-18: ${hexToRgba(palette.accent, 0.18)}`,
		`--p-accent-22: ${hexToRgba(palette.accent, 0.22)}`,
		`--p-accent-40: ${hexToRgba(palette.accent, 0.4)}`,
		// Accent blended toward white (for stripe pattern + seal-mark tints).
		`--p-accent-w22: ${mixHex(palette.accent, 0.22)}`,
		`--p-accent-w42: ${mixHex(palette.accent, 0.42)}`,
		`--p-accent-w45: ${mixHex(palette.accent, 0.45)}`,
		`--p-accent-w86: ${mixHex(palette.accent, 0.86)}`,
		// Aliases for frame shadows defined in skins.js.
		`--f-glow-38: ${hexToRgba(palette.glow, 0.38)}`,
		`--f-glow-20: ${hexToRgba(palette.glow, 0.2)}`,
		// Skin axis vars (holo / frame / texture / type) — the modular layer.
		resolvedSkin.varString
	].join('; ');

	// Write the per-frame pointer CSS vars straight onto the element. Avoids
	// rebuilding the full inline-style string (and a setAttribute flush) 60×/sec.
	function writePointerVars(x, y) {
		if (!cardEl) return;
		const s = cardEl.style;
		s.setProperty('--mx', `${x}%`);
		s.setProperty('--my', `${y}%`);
		s.setProperty('--pointer-x', `${x}%`);
		s.setProperty('--pointer-y', `${y}%`);
		s.setProperty('--bg-x', `${50 + (x - 50) * 0.5}%`);
		s.setProperty('--bg-y', `${50 + (y - 50) * 0.5}%`);
		s.setProperty('--from-center', `${clamp(Math.hypot(y - 50, x - 50) / 50, 0, 1)}`);
	}

	// Push the latest pointer position once per animation frame.
	function commitPointer() {
		rafId = null;
		mouseX = pendingX;
		mouseY = pendingY;
		writePointerVars(mouseX, mouseY);
	}

	function schedulePointer(x, y) {
		pendingX = clamp(x);
		pendingY = clamp(y);
		if (rafId === null && typeof requestAnimationFrame === 'function') {
			rafId = requestAnimationFrame(commitPointer);
		}
	}

	function handlePointerMove(e) {
		if (!cardEl) return;
		const rect = cardEl.getBoundingClientRect();
		schedulePointer(
			((e.clientX - rect.left) / rect.width) * 100,
			((e.clientY - rect.top) / rect.height) * 100
		);
	}

	function settleToCenter() {
		isHovered = false;
		schedulePointer(50, 50);
	}

	// Map device tilt (gamma = left/right, beta = front/back) onto the same
	// 0-100 pointer space the mouse uses, clamped so it never pins to an edge.
	function handleOrientation(event) {
		const gamma = event.gamma ?? 0; // -90..90
		const beta = event.beta ?? 0; // -180..180
		schedulePointer(50 + clamp(gamma, -35, 35) * (50 / 35), 50 + clamp(beta - 45, -35, 35) * (50 / 35));
	}

	function attachGyro() {
		window.addEventListener('deviceorientation', handleOrientation, true);
		gyroEnabled = true;
		removeGyroListener = () =>
			window.removeEventListener('deviceorientation', handleOrientation, true);
	}

	// iOS 13+ needs an explicit permission request triggered by a user gesture.
	async function enableGyro() {
		const evt = typeof DeviceOrientationEvent !== 'undefined' ? DeviceOrientationEvent : null;
		if (!evt) return;
		try {
			if (typeof evt.requestPermission === 'function') {
				const state = await evt.requestPermission();
				if (state !== 'granted') return;
			}
			attachGyro();
		} catch (error) {
			console.warn('HoloCard tilt permission denied:', error);
		}
	}

	onMount(() => {
		// Seed the per-frame pointer vars at centre so the foil starts calm.
		writePointerVars(50, 50);

		// Respect reduced-motion: skip the parallax tilt and never offer gyro.
		reducedMotion =
			typeof window !== 'undefined' &&
			window.matchMedia &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reducedMotion) return cleanup;

		// Coarse pointer (touch) + a motion sensor present → offer tilt.
		const hasMotion = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
		const isTouch =
			typeof window !== 'undefined' &&
			window.matchMedia &&
			window.matchMedia('(pointer: coarse)').matches;
		gyroSupported = hasMotion && isTouch;

		// Android exposes orientation without a permission gate — wire it up now.
		const needsPermission =
			gyroSupported && typeof DeviceOrientationEvent.requestPermission === 'function';
		if (gyroSupported && !needsPermission) attachGyro();

		return cleanup;
	});

	function cleanup() {
		if (rafId !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
		if (removeGyroListener) removeGyroListener();
	}
</script>

<div
	bind:this={cardEl}
	class="holo-card"
	class:is-placeholder={!hasSeed}
	class:reduced-motion={reducedMotion}
	style={cardStyle}
	role="group"
	aria-label={name ? `Holo card for ${name}` : 'Holo card'}
	on:pointermove={handlePointerMove}
	on:pointerenter={() => (isHovered = true)}
	on:pointerleave={settleToCenter}
>
	<div class="holo-layer holo-substrate"></div>
	<div class="holo-layer holo-glow"></div>
	<div class="holo-layer holofoil"></div>
	<div class="holo-layer holo-glare"></div>
	<div class="holo-layer holo-texture"></div>
	<div class="holo-layer holo-laminate"></div>
	<div class="holo-pattern"></div>
	<div class="holo-layer holo-edge"></div>

	{#if gyroSupported && !gyroEnabled}
		<button type="button" class="tilt-toggle" on:click|stopPropagation={enableGyro}>
			✦ tap for tilt
		</button>
	{/if}

	<div class="holo-row holo-row-top">
		<div class="holo-col">
			{#if kicker}<h3 class="holo-kicker">{kicker}</h3>{/if}
			{#if name}<p class="holo-name">{name}</p>{/if}
		</div>

		{#if avatar}
			<div class="avatar-chip" aria-hidden="true">
				{#if avatarUri}
					<img src={avatarUri} alt="" class="avatar-img" draggable="false" />
				{:else}
					<span class="avatar-initials">{initials || '★'}</span>
				{/if}
			</div>
		{/if}
	</div>

	<div class="holo-row holo-row-bottom">
		<div class="holo-col">
			{#if label}<p class="holo-label">{label}</p>{/if}
			{#if id}<p class="holo-id">{id}</p>{/if}
			{#if tagline}<p class="holo-tagline">{tagline}</p>{/if}
		</div>

		<!-- BADGE slot: callers drop a QR / stamp / logo here. Falls back to a seal. -->
		<div class="holo-badge">
			<slot name="badge">
				<div class="holo-seal" aria-hidden="true">
					<svg class="seal-mark" viewBox="0 0 32 36" focusable="false" aria-hidden="true">
						<path
							d="M16 3c-7.1 0-12 5.4-12 13.1V32l3.5-2.2L11 32l3.5-2.2L18 32l3.5-2.2L25 32l3-1.9v-14C28 8.4 23.1 3 16 3Z"
						/>
						<circle cx="11.5" cy="16" r="2.4" />
						<circle cx="20.5" cy="16" r="2.4" />
					</svg>
				</div>
			</slot>
		</div>
	</div>
</div>

<style>
	/* =====================================================================
	   CARD BASE — Saturated multi-stop diagonal gradient using palette vars.
	   A soft top-left white bloom keeps a premium lit-from-within feel.
	   ===================================================================== */
	.holo-card {
		/* Pointer-var defaults so first paint (pre-mount/SSR) is valid + centred. */
		--mx: 50%;
		--my: 50%;
		--pointer-x: 50%;
		--pointer-y: 50%;
		--bg-x: 50%;
		--bg-y: 50%;
		--from-center: 0;
		--hovered: 0;
		/* Self-contained layout (no Tailwind dependency). Standard ID-1 card ratio. */
		position: relative;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		width: 100%;
		max-width: 342px;
		aspect-ratio: 1.586 / 1;
		padding: 1.25rem;
		overflow: hidden;
		box-sizing: border-box;
		/* FRAME axis drives border/radius/shadow; defaults match the soft skin. */
		border-radius: var(--f-radius, 1.55rem);
		background:
			radial-gradient(circle at 12% 14%, rgba(255, 255, 255, 0.32), transparent 38%),
			linear-gradient(
				135deg,
				var(--p-bg-1) 0%,
				var(--p-bg-2) 48%,
				var(--p-bg-3) 100%
			);
		border: var(--f-border, 2px solid rgba(255, 255, 255, 0.38));
		box-shadow: var(
			--f-shadow,
			0 24px 48px var(--f-glow-38), 0 8px 18px var(--f-glow-20)
		);
		/* FRAME drop-shadow (e.g. chunky's hard offset) — composites with the 3D
		   tilt transform so the toy shadow moves with the card, not flat behind it. */
		filter: var(--f-filter, none);
		/* TYPE axis sets the card font. */
		font-family: var(--t-font, inherit);
		color: var(--p-ink);
		transform-origin: center;
		isolation: isolate;
	}

	.holo-card.is-placeholder {
		border-style: dashed;
		box-shadow: 0 14px 32px rgba(79, 70, 68, 0.08);
	}

	/* Every full-bleed effect layer fills the card and ignores the pointer. */
	.holo-layer {
		position: absolute;
		inset: 0;
		pointer-events: none;
		border-radius: inherit;
	}

	/* Content rows sit above the effect layers. */
	.holo-row {
		position: relative;
		z-index: 10;
		display: flex;
		gap: 1rem;
	}
	.holo-row-top {
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.75rem;
	}
	.holo-row-bottom {
		align-items: flex-end;
		justify-content: space-between;
	}
	.holo-col {
		min-width: 0;
	}

	/* SUBSTRATE — FRAME-axis tint over the palette gradient. Transparent for
	   light frames; a dark wash for terminal so "hacker" reads dark on any
	   palette while the holo still picks up the palette's accent colours. */
	.holo-substrate {
		background: var(--f-substrate, transparent);
	}

	/* =====================================================================
	   GLOW — tinted bloom using palette glow colour instead of fixed cream.
	   ===================================================================== */
	.holo-glow {
		background:
			radial-gradient(circle at 18% 22%, rgba(255, 255, 255, 0.44), transparent 32%),
			linear-gradient(
				115deg,
				transparent 0%,
				var(--p-glow-22) 46%,
				transparent 72%
			);
		mix-blend-mode: overlay;
		opacity: 0.52;
	}

	/*
	  HOLOFOIL — pointer-tracked iridescent sheen, fully driven by the HOLO axis.
	  Technique adapted from simeydotme/pokemon-cards-css (MIT).
	  Spectral stops (--holo-c1..6), sweep angle/size, blend mode, filter and
	  opacity envelope all come from the active skin. A radial "reveal" mask
	  centred on the pointer makes the foil BRIGHTEST where you point — so the
	  light intensifies the holo instead of painting a white dot over it.
	*/
	.holofoil {
		background:
			/* Drifting spectral rainbow — parallaxes against pointer via --bg-x/--bg-y. */
			repeating-linear-gradient(
				var(--holo-angle, 110deg),
				var(--holo-c1) 0%,
				var(--holo-c2) 14%,
				var(--holo-c3) 28%,
				var(--holo-c4) 42%,
				var(--holo-c5) 56%,
				var(--holo-c6) 70%,
				var(--holo-c1) 84%
			);
		background-size: var(--holo-size, 400% 400%);
		background-position: var(--bg-x) var(--bg-y);
		mix-blend-mode: var(--holo-blend, color-dodge);
		filter: var(--holo-filter, brightness(0.9) contrast(1.4) saturate(1.6));
		/* Reveal mask: foil is fully present near the pointer and fades toward
		   the far edges, so movement sweeps a lit band across the card. */
		-webkit-mask-image: radial-gradient(
			farthest-corner circle at var(--pointer-x) var(--pointer-y),
			rgba(0, 0, 0, 1) 0%,
			rgba(0, 0, 0, 0.85) 30%,
			rgba(0, 0, 0, 0.5) 65%,
			rgba(0, 0, 0, 0.28) 100%
		);
		mask-image: radial-gradient(
			farthest-corner circle at var(--pointer-x) var(--pointer-y),
			rgba(0, 0, 0, 1) 0%,
			rgba(0, 0, 0, 0.85) 30%,
			rgba(0, 0, 0, 0.5) 65%,
			rgba(0, 0, 0, 0.28) 100%
		);
		/* Calm at rest, blooms with pointer distance + hover. Floor/gain per skin.
		   The pointer mask already concentrates the foil, so the envelope can sit
		   high without the old "white dot" problem. */
		opacity: calc(
			var(--holo-rest, 0.26) + (var(--from-center) * var(--holo-bloom, 0.5)) +
				(var(--hovered) * 0.34)
		);
		transition: opacity 280ms ease;
		border-radius: inherit;
	}

	/*
	  GLARE — a SOFT, wide sheen, not a hard hotspot. It widens the lit area and
	  adds gentle dimensional gloss that follows the pointer, but uses a low
	  white ceiling + soft-light blend so it lifts the foil's colour rather than
	  bleaching a point of light over it.
	*/
	.holo-glare {
		background: radial-gradient(
			farthest-corner ellipse at var(--pointer-x) var(--pointer-y),
			rgba(255, 255, 255, 0.34) 0%,
			rgba(255, 255, 255, 0.12) 32%,
			transparent 68%
		);
		mix-blend-mode: soft-light;
		opacity: calc(0.18 + (var(--from-center) * 0.3) + (var(--hovered) * 0.28));
		transition: opacity 220ms ease;
		border-radius: inherit;
	}

	/* TEXTURE axis — surface grain/scanlines/halftone/sparkle overlay. */
	.holo-texture {
		background-image: var(--tx-image, none);
		background-size: var(--tx-size, auto);
		mix-blend-mode: var(--tx-blend, normal);
		opacity: var(--tx-opacity, 0);
		border-radius: inherit;
	}

	/* Mobile-only affordance to opt into gyroscope tilt (iOS permission gate).
	   Sized to a >=44px tap target — it unlocks the whole gyro experience. */
	.tilt-toggle {
		position: absolute;
		bottom: 0.5rem;
		left: 50%;
		transform: translateX(-50%);
		z-index: 20;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 44px;
		padding: 0 1rem;
		border-radius: 999px;
		border: 2px solid rgba(255, 255, 255, 0.72);
		background: rgba(255, 255, 255, 0.22);
		color: var(--p-ink);
		font-size: 0.7rem;
		font-weight: 900;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		backdrop-filter: blur(6px);
		box-shadow: 0 6px 14px var(--p-glow-28);
		cursor: pointer;
		transition:
			transform 140ms ease,
			background 140ms ease;
	}

	.tilt-toggle:active {
		transform: translate(-50%, 0) scale(0.96);
		background: rgba(255, 255, 255, 0.38);
	}

	.holo-laminate {
		background:
			linear-gradient(118deg, transparent 5%, rgba(255, 255, 255, 0.34) 21%, transparent 38%),
			linear-gradient(28deg, transparent 20%, rgba(255, 255, 255, 0.18) 48%, transparent 70%),
			repeating-linear-gradient(
				118deg,
				rgba(255, 255, 255, 0) 0 18px,
				rgba(255, 255, 255, 0.18) 19px 20px,
				rgba(255, 255, 255, 0) 21px 38px
			);
		opacity: 0.54;
		mix-blend-mode: soft-light;
	}

	.holo-edge {
		border-radius: inherit;
		box-shadow:
			inset 0 0 0 1px rgba(255, 255, 255, 0.62),
			inset 0 -1px 0 rgba(0, 0, 0, 0.1),
			inset 0 1px 0 rgba(255, 255, 255, 0.86);
	}

	/* =====================================================================
	   TEXT — palette ink vars replace hardcoded grays.
	   ===================================================================== */
	.holo-kicker {
		margin: 0;
		font-size: 0.6875rem;
		font-weight: 900;
		text-transform: uppercase;
		letter-spacing: 0;
		color: var(--p-ink-soft);
	}

	.holo-label {
		margin: 0;
		font-size: 0.625rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0;
		color: var(--p-ink-soft);
	}

	.holo-tagline {
		margin: 0.25rem 0 0;
		font-size: 0.7rem;
		font-style: italic;
		line-height: 1.3;
		color: var(--p-ink-soft);
		max-width: 170px;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.holo-name {
		/* TYPE axis drives size/weight/casing/tracking. */
		margin: 0.25rem 0 0;
		max-width: 190px;
		font-size: var(--t-name-size, 1.56rem);
		font-weight: var(--t-name-weight, 900);
		text-transform: var(--t-transform, none);
		letter-spacing: var(--t-tracking, 0);
		line-height: 1.08;
		overflow-wrap: break-word;
		color: var(--p-ink);
		text-shadow:
			0 1px 0 rgba(255, 255, 255, 0.28),
			0 8px 20px var(--p-glow-16);
		text-wrap: balance;
	}

	.holo-id {
		margin: 0.25rem 0 0;
		font-family: ui-monospace, 'SFMono-Regular', monospace;
		font-size: 0.875rem;
		font-weight: 900;
		color: var(--p-ink);
	}

	/* =====================================================================
	   PATTERN — diagonal stripe band using palette accent colour.
	   ===================================================================== */
	.holo-pattern {
		position: absolute;
		top: 0;
		right: 0;
		height: 100%;
		width: 7rem;
		pointer-events: none;
		background: repeating-linear-gradient(
			135deg,
			var(--p-accent-w86) 0 5px,
			rgba(255, 255, 255, 0.18) 5px 10px,
			rgba(255, 255, 255, 0.06) 10px 15px
		);
		clip-path: polygon(24% 0, 100% 0, 100% 100%, 0 100%);
		opacity: 0.72;
		filter: saturate(1.12);
	}

	.holo-card.is-placeholder .holo-pattern {
		opacity: 0.24;
	}

	/* =====================================================================
	   AVATAR CHIP — DiceBear avatar. Chunky border, hard-ish shadow.
	   ===================================================================== */
	.avatar-chip {
		display: grid;
		place-items: center;
		height: 3.5rem;
		width: 3.5rem;
		flex-shrink: 0;
		overflow: hidden;
		border-radius: 1rem;
		background: rgba(255, 255, 255, 0.22);
		border: 2.5px solid rgba(255, 255, 255, 0.72);
		box-shadow:
			0 8px 20px var(--p-glow-32),
			0 2px 0 rgba(255, 255, 255, 0.52) inset;
	}

	.avatar-img {
		height: 100%;
		width: 100%;
		object-fit: cover;
		border-radius: inherit;
	}

	.avatar-initials {
		font-size: 1.1rem;
		font-weight: 900;
		color: var(--p-ink);
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.3);
	}

	/* BADGE — caller's slot area (QR/stamp/logo). Sized to the seal default. */
	.holo-badge {
		flex-shrink: 0;
	}

	/* =====================================================================
	   SEAL — default badge when no `badge` slot content is supplied.
	   ===================================================================== */
	.holo-seal {
		display: grid;
		place-items: center;
		height: 3rem;
		width: 3rem;
		flex-shrink: 0;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.22);
		border: 2px solid rgba(255, 255, 255, 0.52);
		box-shadow: 0 6px 14px var(--p-glow-24);
	}

	.seal-mark {
		width: 32px;
		height: 36px;
		fill: rgba(255, 255, 255, 0.92);
		filter: drop-shadow(0 3px 0 var(--p-accent-w42));
	}

	.seal-mark circle {
		fill: var(--p-ink);
	}

	@media (max-width: 360px) {
		.holo-card {
			padding: 1rem;
		}

		.holo-name {
			font-size: 1.3rem;
			line-height: 1.12;
		}

		.passport-qr-stamp {
			width: 3.55rem;
			height: 3.55rem;
			border-radius: 0.8rem;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.holo-card {
			animation: passportReveal 420ms cubic-bezier(0.2, 0.9, 0.2, 1.12) both;
		}

		/* Idle drift only while at rest — once the pointer takes over it sets
		   background-position directly, so the animation would fight it. */
		.holo-card:not([style*='--hovered: 1']) .holofoil {
			animation: foilDrift 7s ease-in-out infinite alternate;
		}
	}

	.holo-card:not(.is-placeholder) {
		/* GPU hint: this element re-composites every pointer frame. */
		will-change: transform;
		transition:
			transform 160ms ease,
			box-shadow 120ms ease;
		transform: perspective(620px) rotateX(calc((var(--my) - 50) * -0.12deg))
			rotateY(calc((var(--mx) - 50) * 0.12deg));
	}

	/* Reduced-motion: keep depth but drop the pointer-following parallax tilt. */
	.holo-card.reduced-motion:not(.is-placeholder) {
		will-change: auto;
		transform: perspective(620px);
	}

	/* Keep perspective() in both keyframes so handing off to the resting tilt
	   transform (also perspective-based) doesn't pop. */
	@keyframes passportReveal {
		from {
			opacity: 0;
			transform: perspective(620px) translateY(10px) scale(0.94) rotate(-1deg);
		}
		to {
			opacity: 1;
			transform: perspective(620px) translateY(0) scale(1) rotate(0);
		}
	}

	/* Idle shimmer: gently drift the spectral rainbow on a slight diagonal so the
	   card breathes at rest. Position-only — the per-skin filter is untouched. */
	@keyframes foilDrift {
		0% {
			background-position: 0% 35%;
		}
		100% {
			background-position: 100% 65%;
		}
	}
</style>
