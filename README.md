# holopass ✨

Lush, pointer-tracked **holofoil cards** for the web. Drop in a seed and a name — get a one-of-a-kind collectible card with an iridescent foil that follows the cursor (and tilts with the phone on mobile).

![Live pointer-tracked holofoil tilt on vibrant and nebula HoloCards](./screenshots/tilt.gif)

Built with Svelte 5. Self-contained CSS (no Tailwind needed). Offline avatars via DiceBear.

```svelte
<script>
	import { HoloCard } from 'holopass';
</script>

<HoloCard
	seed="ada@lovelace.dev"
	kicker="Membership"
	name="Ada Lovelace"
	label="ID"
	id="HP-0001"
	tagline="first programmer"
/>
```

## Why

Everything is **deterministic from the `seed`** — same seed, same card, every time. So a user's card is _theirs_. Under the hood the look is decomposed into independent **axes** (holo · frame · texture · type · avatar · palette); each is picked independently from the seed, so a handful of small definitions multiply into thousands of unique combinations.

The HOLO axis has six foil techniques: `rainbow` · `oily` · `pearl` · `prismatic` · `galaxy` · `swirl`. `galaxy` pairs naturally with the `stars` texture (a pure-CSS starfield — no image asset) for a cosmos/nebula look; the `nebula` named skin bundles both.

### Named skins

![Five named holopass skins: vibrant, neonBrut, hacker, unicorn, and nebula](./screenshots/skins.png)

### Six foil techniques

![Side-by-side comparison of all six holo foil techniques: rainbow, oily, pearl, prismatic, galaxy, and swirl](./screenshots/holo-tour.png)

## Props

| Prop      | Type      | Default | Notes                                                              |
| --------- | --------- | ------- | ------------------------------------------------------------------ |
| `seed`    | `string`  | `''`    | Drives skin + palette + avatar deterministically.                  |
| `name`    | `string`  | `''`    | The big title line.                                                |
| `id`      | `string`  | `''`    | Mono id line.                                                      |
| `kicker`  | `string`  | `''`    | Small label above the name.                                        |
| `label`   | `string`  | `''`    | Small label above the id.                                          |
| `tagline` | `string`  | `''`    | Optional italic flavour line.                                      |
| `skin`    | `string`  | `''`    | Force a preset: `vibrant` · `neonBrut` · `hacker` · `unicorn` · `nebula`. |
| `avatar`  | `boolean` | `true`  | Show the generated avatar chip.                                    |

### `badge` slot

The bottom-right area is a slot — drop a QR code, a logo, a stamp, anything:

```svelte
<HoloCard seed="..." name="...">
	<div slot="badge">
		<img src={qrDataUri} alt="" />
	</div>
</HoloCard>
```

If empty, a small seal mark is shown.

## Engine API

For building your own card UI or exploring the skin space:

```js
import { selectSkin, selectNamedSkin, shuffleSkinSeed, PALETTES, buildAvatar } from 'holopass';

selectSkin('ada'); // → { name, palette, choices, vars, avatarStyle, varString }
buildAvatar('ada', 'thumbs'); // → data:image/svg+xml URI
```

## CSP notes

Fully offline — no fetches, no eval, no inline scripts. A strict Content-Security-Policy
needs just two allowances: `style-src` (or `style-src-attr`) `'unsafe-inline'` for the
skin vars on the component's inline `style` attribute, and `img-src data:` for the
DiceBear avatar data-URI. Nothing `script-src`-shaped is required.

## Accessibility & performance

- Respects `prefers-reduced-motion` (drops the parallax tilt + gyroscope).
- Gyroscope tilt is opt-in on iOS (permission-gated) and the toggle is a ≥44px tap target.
- Per-frame pointer updates are rAF-throttled and write only the changing CSS vars.
- No `color-mix()` dependency — renders on Safari < 16.2 / Chrome < 111.

## Credits

The holofoil shine technique is adapted from [simeydotme/pokemon-cards-css](https://github.com/simeydotme/pokemon-cards-css) (MIT). Avatars by [DiceBear](https://www.dicebear.com).

## License

MIT
