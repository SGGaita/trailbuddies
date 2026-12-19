# Trailbuddies: where we are (handoff)

Last updated 19 December 2026. Read this with `CLAUDE.md` before picking up the next issue.

## How work runs

One issue per "next":

1. `git fetch origin +refs/heads/main:refs/remotes/origin/main` (plain `git fetch` doesn't update it in the cloud clone), then branch from `origin/main`.
2. Ask the user 3–4 clarifying questions for anything bigger than a small fix.
3. Build: rules in `packages/` (pure JS + Jest) first, then API, then web screens.
4. Check locally: `pnpm lint`, `pnpm test`, `pnpm content:validate`; API `ruff check . && pytest`; rebuild the web app and run the affected Playwright specs on phone, tablet and desktop. Look at the screenshots.
5. Open the PR with `gh api .../pulls` (GraphQL is blocked). Merge **only** when the latest run of both checks (`api`, `web-and-packages`) is `completed/success`; never on a timeout.
6. After merge: check the Vercel statuses on the merge commit. If the PR has a migration, the user approves **Migrate production database** in GitHub Actions.

### Things that have caught us out

- Changed a content schema? Run `pnpm --filter @trailbuddies/content-schema schemas:api`, or the API's vendored-schema test fails.
- New learner field? Add it to `services/api/tests/test_migrations.py` and the field list in `apps/web/e2e/account.spec.js` (both check data minimisation).
- Tests that reload after saving must call `settled(page)` first, or a slow CI runner drops the IndexedDB write.
- A raw colour in a screen fails lint; use `@/lib/tokens`. Only the art generators (`lib/art.js`, `itemArt.js`, `scenes.js`, `roomArt.js`, `stickerArt.js`) may use hex.
- Third-party libraries that need real colours (QR codes, canvas, MUI palette) take the raw `@trailbuddies/tokens`, not the CSS-variable ones.
- A Docker Hub pull or login error in CI is GitHub's side; re-run the failed jobs.
- CI and the API image build have separate queues (PR #410), so a merge no longer cancels CI.

## Done recently (December 2026)

| PR | What |
|---|---|
| #419–#420 | Brand palette (Playful Purple buttons, Deep Navy text), Fredoka/Baloo 2/Nunito |
| #421 | Logo, app icon, splash and menu icons uploaded in /admin (CMS-16), launch splash (ONB-15) |
| #422–#423 | Admin may publish alone; pick which changes go into a release (CMS-17) |
| #424 | Wordmark in the picker header, Install app button, brand pictures reach devices |
| #425–#426 | ACC-08: every colour from tokens + lint guard + /admin/style; night mode (Light/Dark/Device) |
| #427 | ONB-08 Add me too: adults without a birth date, study-partner buddy tone (migration 0020) |
| #428 | FAM-04 Birthday celebration; started subjects keep their stage |
| #429 | RWD-06 Treasure room (migration 0021) |
| #430 | RWD-07 Sticker albums with open packs |

Both production migrations (0020, 0021) have been applied.

## Next up

Sprint 21, still open:

- **#179 RWD-10 Game unlocks and trail decorations** (not started). Proposed defaults, waiting for the user's confirmation:
  - memory card backs to buy: Space, Ocean, Jungle, Candy; chosen on the memory start screen;
  - trail decorations (flags, lanterns, flowers, balloons) lining the trail path, one chosen at a time in the shop;
  - sold in a "Games & trails" shop tab, as `treasure_spent` with new kinds; pictures drawn in code and replaceable in /admin like room things and stickers.
- **#126 BLD-05** More templates · **#127 BLD-13** Organise my library · **#128 BLD-14** Desktop Lesson Builder.

Other open work: #417 CMS-15 item library, #389 load units on demand, #391–#393 stretch-break options, #5 OPS-03 (decision needed: API on a VPS vs staying on Vercel).

## Waiting on the user

- Publish the uploaded logo, icons and splash: /admin → Review & publish, tick only "Logo, icons and splash".
- Re-upload pictures that came out with black backgrounds (fixed in #416; old copies keep the black).
- /admin/content → "Bring in new trails and units", then review and publish them.
- Decide #5.
