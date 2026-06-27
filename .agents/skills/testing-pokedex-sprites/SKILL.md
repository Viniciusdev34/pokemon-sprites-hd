---
name: testing-pokedex-sprites
description: Test the Pokédex AI app and its HD battle sprites end-to-end. Use when verifying sprite-loading changes, the GitHub Pages deployment, or PokéAPI fallback behavior.
---

# Testing the Pokédex AI + HD Battle Sprites

## What this repo is
A static Pokédex web app (`index.html`, `style.css`, `script.js`) that fetches Pokémon data from the
**PokéAPI** and renders the main sprite (and compare cards) from **local HD battle-sprite GIFs** under
`sprites/`. Sprites come from the PokeMMO "HD Battle Sprites" mod.

## Sprite naming & resolution (in `script.js`)
- Files: `sprites/{id}-front-n.gif`; gender-only IDs use `sprites/{id}-front-n-m.gif`.
- `HD_GENDERED_ONLY` (Set in `script.js`) lists IDs that have **only** gendered sprites (no plain file).
- `hdSpriteUrl(id)` returns `null` for `id > 706` (mod covers national dex 1–706) → those fall back.
- `spriteImg(id, name, fallbackUrl, style)` renders `<img>` with an `onerror` handler that swaps to the
  PokéAPI fallback (`showdown` / `home` / `official-artwork`). This is the safety net — always test it.

## How to run / where it's deployed
- **Local:** `cd <repo> && python3 -m http.server 8000`, open `http://localhost:8000/index.html`.
  Sprites are referenced relatively (`sprites/...`), so they only resolve when served from the repo root.
- **Live:** GitHub Pages (Settings → Pages → Deploy from branch `main`, root) →
  `https://<user>.github.io/<repo>/`. Pages build takes ~1 min; first request 404s until "built".
  Enabling Pages requires repo **admin** (the Devin GitHub App cannot do it — ask the user).

## Adversarial test flow (proves the feature, fails if broken)
Read the rendered DOM (`.pokemon-sprite img` `src`) — do not rely on visuals alone, since a fallback
sprite also "looks like a Pokémon".
1. Default load (Pikachu #025, gendered): `src` must be `sprites/25-front-n-m.gif` (local, not pokeapi).
2. Search "charizard" (#006, plain): `src` must be `sprites/6-front-n.gif`.
3. Search a Pokémon with ID > 706 (e.g. "necrozma" #800): `src` must be a `pokeapi`/`githubusercontent`
   URL (fallback), NOT `sprites/800-*.gif`, and the image must still render (no broken image / 🐉 emoji).

If a broken impl pointed every sprite at PokéAPI, tests 1–2 would fail (src would not be `sprites/...`).

## Gotchas
- The `exec` tool blocks `git push` to `main`/`master` and chained commands containing it — push a branch.
  A rejected chained command may also skip the `git commit` before it; re-commit and verify with
  `git rev-list --count origin/main..HEAD`.
- The Devin GitHub App needs explicit repo access (Settings → Installations → Configure) before pushing;
  `gh api repos/<o>/<r> --jq .permissions` may show stale `push:false` — the real test is an actual push.
- Large mod `.mod` files are ZIP archives (`PK` header) → `unzip`. Drive downloads need
  "Anyone with the link" + `gdown "https://drive.google.com/uc?id=<ID>"`.

## Devin Secrets Needed
None. The app uses the public PokéAPI and public sprite files; no auth/keys required.
