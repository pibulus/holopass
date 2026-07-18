# FABLE AUDIT — holopass

**Date**: 2026-07-18 · **Branch**: `fable-audit-2026-07-18` · **Auditor**: Fable (background session)
**Scope**: security + fleet-consistency audit of holopass; read-only recon of the 8 fleet apps.

---

## What holopass actually is (3 sentences)

holopass is a **standalone Svelte 5 visual component library** that renders pointer-tracked
holofoil membership cards, deterministically styled from any seed string (FNV-1a hash → skin
axes + palette + offline DiceBear avatar). It is **entirely client-side and stateless**: no
accounts, no tokens, no licenses, no localStorage/cookies/IndexedDB, no network calls, no
Square integration — its whole trust model is "props in, pixels out." The account/supporter/
vault machinery the fleet associates with the holo card lives **in the apps** (TalkType's
server license system, DaySay's supporter module), not in this repo.

> **Premise correction for the coordinator**: the tasking described holopass as "Pablo's
> account/supporter/vault system." That is not what this repo is. holopass is the extracted
> *visual* half of TalkType's passport. The account half has **no canonical package at all**
> — that absence is the biggest finding of this audit (see F1).

---

## Security findings, ranked

### F1 — STRUCTURAL (highest impact): the account layer has no golden source; holopass isn't it
- **The claim to verify**: "TalkType fixed token expiry + license-race locally — does
  holopass's canonical copy have the equivalent, so future apps don't inherit the bug fresh?"
- **Verified reality**: holopass contains **zero** token/license/expiry/storage code, so there
  is nothing here to fix — but there is also nothing here to copy. The real fixes live only in
  TalkType:
  - Token expiry: `talktype/src/lib/server/supporter/licenseCrypto.js` — `TOKEN_TTL_SECONDS =
    365d`, `exp` stamped at issue, expired tokens rejected at verify (with a deliberate grace
    path for legacy tokens minted before `exp` existed). Confirmed present and checked.
  - License race: `talktype/src/lib/server/supporter/licenseStore.js` — `id:
    licenseIdForCheckout(checkout.id)` ("Deterministic id so a webhook-vs-claim race mints
    identical objects") + re-read-and-guard before push. Confirmed present.
- **The actual bad path**: an app that wants "the account system" today has no package to
  install. It copies whichever neighbour it finds first. corruptor and dr_shrink already did
  exactly this and each hand-rolled a *different, weaker* system (see F2/F3 and the matrix).
  Every new copy re-diverges, and none of them inherit TalkType's expiry/race fixes because
  those fixes live in app code, not a shared source. This is the "inherits the bug fresh"
  scenario — it's just happening via *absence of a golden source* rather than a stale one.
- **Closest thing to a canon**: `daysay/src/lib/supporter/README.md` explicitly documents a
  portable minimum (env codes + timing-safe validate + localStorage) and names TalkType's
  signed-token store as a deliberate "upgrade seam." That README is a doc, not a package —
  nothing enforces it.

### F2 — MEDIUM (in-app, not in holopass): corruptor's supporter gate is a bare localStorage boolean
- `corruptor/src/lib/services/supporterService.js`: `localStorage.setItem('corruptor-supporter',
  'true')` is the entire unlock; the file's own header says it's a stub awaiting real payments.
- **Exploit path**: DevTools → `localStorage.setItem('corruptor-supporter','true')` → refresh →
  500MB/200-file supporter limits unlocked. Two keystrokes, no code needed.
- **Severity honestly assessed**: perks are limits on a client-side tool, Pablo's house law is
  trust-based cosmetic gating, and the code *says* it's a placeholder. Not a vulnerability so
  much as a consistency debt — but it is the weakest gate in the fleet and it raises
  server-side costs if corruptor ever proxies work.

### F3 — LOW: dr_shrink client-side SHA-256 whitelist
- `dr_shrink/src/lib/services/supporterService.js`: codes checked against pre-computed SHA-256
  hashes shipped in the client bundle, 365-day localStorage expiry.
- **Exploit path**: same DevTools flag-set as F2 (set the localStorage keys directly; the hash
  check only gates the *entry form*). ~33-bit code entropy is also offline-bruteforceable from
  the shipped hashes in theory. Again trust-based by design — noted for the matrix, not urgent.
- Notably dr_shrink *does* implement expiry — the only client-side variant that does.

### F4 — LOW: holopass CSP posture (doc-level, now corrected)
- holopass needs two CSP allowances from a host app: **`style-src`/`style-src-attr
  'unsafe-inline'`** (the skin vars ship on the component's inline `style` attribute — the
  per-frame pointer vars use CSSOM `setProperty`, which CSP does not block) and **`img-src
  data:`** (DiceBear avatar is a `data:image/svg+xml` URI).
- No `eval`, no `new Function`, no inline `<script>`, no external fetches — nothing that would
  force a `script-src` concession. The old comment in `avatar.js` claiming "no CSP concerns"
  was misleading and has been corrected (see fixes).
- SVG-in-`<img>` does not execute scripts, and DiceBear generates its own SVG from the seed via
  PRNG (the seed string is never interpolated into markup), so the data URI is not an XSS vector.

### F5 — CLEAN: holopass XSS / injection / secrets audit
- All user-visible props (`name`, `id`, `kicker`, `label`, `tagline`) render through Svelte
  text interpolation (auto-escaped). **No `{@html}`, no `innerHTML`, no `document.write`**
  anywhere in the repo.
- The seed can be any hostile string; it only ever feeds FNV-1a hashes that *index into fixed
  internal tables*. No user string ever reaches the inline style — so no CSS-injection path
  either. `hexToRgba`/`mixHex`/`parseHex` reject non-hex input; `buildAvatar` is try/caught.
- Secret scan (api key / secret / token / password / sandbox / sq0 / bearer): **zero hits**.
  No endpoints, no test credentials, nothing to leak on verbatim copy.
- Tests: 19/19 pass.

### F6 — NOTE (perf, backport candidate): one gyro listener per card
- `HoloCard.svelte` attaches a `deviceorientation` window listener **per mounted card** on
  Android touch devices. DaySay's distillation (`holoShine.js`) already fixed this with a
  single shared broadcast feed because "a long timeline mounts hundreds of these." That
  improvement never flowed back to this golden source. Not fixed here (runtime-behavior
  change = Pablo's call), but it's the first thing to port back.

---

## Integration matrix (verified by grep, all 8 apps)

| App | Holo visual | Account/supporter system | Verdict |
| --- | --- | --- | --- |
| **talktype** | Pre-extraction fork: `cartridges/MembershipCard.svelte` + `passportSkins.js` (the ANCESTOR of holopass) | **Heaviest**: server HMAC tokens w/ 365d expiry, deterministic-id license store, Square payments, vault (encryption + QR handshake) | Has everything; shares nothing |
| **daysay** | `holoShine.js` — a deliberate *subtle* distillation of holopass (shine action, no rainbow foil) + CSS holofoil perk | **Distilled**: env codes, timing-safe server validate, localStorage store; portable-pattern README | The intended lightweight canon, but only as a doc |
| **ziplist** | none | **Heavy-ish**: Square contributor system (`contributorCodes.js`, `paymentStore.js`, `squareProvider.js`); code check is plain `includes`, not timing-safe like daysay's | Independent third implementation |
| **corruptor** | none | **Stub**: localStorage boolean + placeholder codes (F2) | Fourth implementation, weakest |
| **dr_shrink** | none | **Client-only**: SHA-256 whitelist + 365d expiry (F3) | Fifth implementation |
| **riffrap** | none | none | Greenfield |
| **metasplash** | none | none | Greenfield |
| **metaflush** | none | none | Greenfield |

**Drift within the visual layer**: holopass's skin engine vs TalkType's `passportSkins.js` is
functionally identical (same axes, values, `guardHoloForInk`, 8+placeholder palettes) — the
only real divergence is seed selection (TalkType slices a 64-hex vault hash; holopass hashes
any string with FNV-1a), so the same seed renders *different* cards across the two — by
design, but worth knowing. **Nobody imports the `holopass` package itself** (not in any app's
package.json; not published to npm). The claim "wired into daysay and talktype" is true only
in spirit: talktype predates the extraction, daysay took a hand-distilled variant.

**Count**: 5 different account implementations across 8 apps, 0 shared code, 3 apps with nothing.

---

## Recommendation (blunt)

**The visual library is ready; the "account experience" is not a thing you can roll out,
because it doesn't exist as a thing.**

1. **holopass as-is**: safe to adopt in all 8 apps today. It is clean, stateless, tested, and
   leak-free. Two footnotes only: document the CSP needs (done in README) and backport
   daysay's shared-gyro-feed before any app renders many cards per page (F6).
2. **Before any "one consistent account experience" rollout**: pick a canon and make it code,
   not a README. The pragmatic call given the anti-scale house style: promote **DaySay's
   supporter module** (env codes + timing-safe validate + localStorage) to a copyable package
   — either a `holopass/supporter` sibling or its own repo — with TalkType's signed-token +
   deterministic-id store as the documented upgrade seam. Then retire corruptor's stub and
   dr_shrink's hash whitelist onto it. Rolling out anything *before* that just mints
   implementations six through eight.
3. **Do not** copy TalkType's full vault/token system fleet-wide; it is proportionate to
   TalkType's volume and nothing else needs its weight yet (daysay's README already says this,
   correctly).

## Safe fixes applied on this branch

- `src/lib/HoloCard.svelte` — removed dead `.passport-qr-stamp` CSS block (stale leftover from
  the TalkType passport extraction; the class is never rendered by this component).
- `src/lib/avatar.js` — corrected the misleading "no CSP concerns" comment (a strict CSP still
  needs `img-src data:`).
- `README.md` — added a short CSP notes section (`style-src 'unsafe-inline'` + `img-src data:`,
  nothing script-shaped needed).
- Deliberately **not** touched: gyro listener sharing (F6, behavior change), the dead
  `--f-ink-shift` skin var (kept for diff-parity with TalkType's fork), anything in any other
  app's repo.

---

## 5-line summary

1. holopass is a clean, stateless client-side holofoil card library — NOT the fleet's account/vault system; it has no token/expiry/storage surface at all, and no XSS, secret, or eval-shaped risk (19/19 tests pass).
2. TalkType's token-expiry + deterministic-id race fixes are confirmed present in TalkType, but there is NO golden source for the account layer anywhere — 5 divergent implementations exist across 8 apps (talktype, daysay, ziplist, corruptor-stub, dr_shrink), 3 apps have nothing, and zero code is shared.
3. Weakest gates: corruptor's unlock is a bare localStorage boolean (two-keystroke DevTools bypass) and dr_shrink ships its code hashes client-side — both trust-based by design, noted not fixed.
4. Safe fixes committed on `fable-audit-2026-07-18`: dead passport-era CSS removed, misleading CSP comment corrected, CSP notes added to README; gyro-listener-per-card perf backport (daysay already solved it) left as Pablo's call.
5. Verdict: adopt holopass visually in all 8 apps as-is, but do NOT roll out "the account system" yet — first promote DaySay's supporter module to an actual shared package (with TalkType's token store as the upgrade seam), or the fleet mints divergent implementation #6.
