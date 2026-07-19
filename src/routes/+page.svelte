<script>
	import { HoloCard, NAMED_SKINS, SKIN_AXES, selectSkin } from '$lib/index.js';

	const named = [
		{ skin: 'vibrant', seed: 'ada-lovelace', name: 'Ada Lovelace', id: 'HP-0001' },
		{ skin: 'neonBrut', seed: 'grace-hopper', name: 'Grace Hopper', id: 'HP-0002' },
		{ skin: 'hacker', seed: 'alan-turing', name: 'Alan Turing', id: 'HP-0003' },
		{ skin: 'unicorn', seed: 'katherine-j', name: 'Katherine Johnson', id: 'HP-0004' },
		{ skin: 'nebula', seed: 'vera-rubin', name: 'Vera Rubin', id: 'HP-0005' }
	];

	// A spread of seeds → deterministic shuffle skins (real entropy).
	const shuffles = Array.from({ length: 8 }, (_, i) => {
		const seed = `member-${i + 1}`;
		const s = selectSkin(seed);
		return {
			seed,
			name: `Member ${i + 1}`,
			id: `HP-${String(1000 + i)}`,
			label: `${s.palette.name} · ${s.choices.holo}/${s.choices.frame}/${s.choices.type}`
		};
	});

	// One real seed per HOLO option, found by brute-forcing selectSkin() rather
	// than forcing choices — keeps this demo honest to how holopass actually
	// resolves a card (skin prop only takes a NAMED_SKINS name, not raw axes).
	const holoOptions = Object.keys(SKIN_AXES.holo);
	const holoTour = holoOptions.map((holo) => {
		let seed = `holo-tour-${holo}`;
		for (let i = 0; i < 500; i += 1) {
			const candidate = `holo-tour-${holo}-${i}`;
			if (selectSkin(candidate).choices.holo === holo) {
				seed = candidate;
				break;
			}
		}
		const s = selectSkin(seed);
		return { seed, holo, label: `${s.choices.holo} · ${s.palette.name}` };
	});
</script>

<main>
	<header>
		<h1>holopass</h1>
		<p>Lush, pointer-tracked holofoil cards. Hover a card. Every seed is one of a kind.</p>
	</header>

	<section>
		<h2>Named skins</h2>
		<div class="grid">
			{#each named as n}
				<div class="cell">
					<span class="tag">{n.skin}</span>
					<HoloCard
						seed={n.seed}
						skin={n.skin}
						kicker="Membership"
						name={n.name}
						label="ID"
						id={n.id}
						tagline="holopass demo card"
					/>
				</div>
			{/each}
		</div>
	</section>

	<section>
		<h2>Seed shuffle</h2>
		<p class="muted">No skin prop — each seed independently picks every axis.</p>
		<div class="grid">
			{#each shuffles as s}
				<div class="cell">
					<span class="tag mono">{s.label}</span>
					<HoloCard seed={s.seed} kicker="Membership" name={s.name} label="ID" id={s.id} />
				</div>
			{/each}
		</div>
	</section>

	<section>
		<h2>Holo axis tour</h2>
		<p class="muted">One real seed per HOLO option — every foil technique, side by side.</p>
		<div class="grid">
			{#each holoTour as t}
				<div class="cell">
					<span class="tag mono">{t.label}</span>
					<HoloCard seed={t.seed} kicker="Membership" name="Holo Test" label="ID" id={`HP-${t.holo}`} />
				</div>
			{/each}
		</div>
	</section>

	<section>
		<h2>Badge slot</h2>
		<p class="muted">Drop anything into the bottom-right — a QR, a logo, a stamp.</p>
		<div class="grid">
			<div class="cell">
				<HoloCard seed="badge-demo" skin="vibrant" kicker="Membership" name="Badge Demo" label="ID" id="HP-9999">
					<div slot="badge" class="demo-badge">QR</div>
				</HoloCard>
			</div>
		</div>
	</section>
</main>

<style>
	:global(body) {
		margin: 0;
		background: #15101f;
		color: #fff;
		font-family: system-ui, sans-serif;
	}
	main {
		max-width: 1100px;
		margin: 0 auto;
		padding: 2.5rem 1.5rem 5rem;
	}
	header h1 {
		font-size: 2.4rem;
		margin: 0;
		letter-spacing: -0.02em;
	}
	header p {
		opacity: 0.7;
		margin: 0.4rem 0 0;
	}
	h2 {
		margin: 2.5rem 0 0.4rem;
		font-size: 1.1rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		opacity: 0.85;
	}
	.muted {
		opacity: 0.55;
		font-size: 0.85rem;
		margin: 0 0 1rem;
	}
	.grid {
		display: flex;
		flex-wrap: wrap;
		gap: 2rem;
		margin-top: 1rem;
	}
	.cell {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		align-items: center;
	}
	.tag {
		font-size: 0.72rem;
		font-weight: 700;
		opacity: 0.6;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.tag.mono {
		font-family: ui-monospace, monospace;
		text-transform: none;
		color: #9fe;
	}
	.demo-badge {
		display: grid;
		place-items: center;
		height: 3.4rem;
		width: 3.4rem;
		border-radius: 0.9rem;
		background: #fff;
		color: #111;
		font-weight: 900;
		box-shadow: 0 8px 20px rgba(0, 0, 0, 0.3);
	}
</style>
