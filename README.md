<!-- DEEPLOCK -->

# DEEPLOCK

**Something down here learned to look like us.**

You run the night airlock of Marrow Station, 3400 m under the sea. Divers come in one by one from their mini-subs. Most of them are tired crew who want a hot meal. Some of them are **Driftborn**: copies of real people, with perfect papers, that only give themselves away in one small way. Admit, deny, or flood the lock and purge, before their air runs out.

A 3D paranoia and inspection game for the browser. It runs on desktop and phones, in 14 languages, and needs no install.

## The game

- **Shift by shift.** Every shift adds one rule or one Driftborn tell, so you learn it as you go. Shift 1 is only about the manifest. By shift 10 you are juggling four paper checks and six ways to spot a copy.
- **Endless from shift 11.** Shifts keep coming, shorter and harder, and a shift may bring an event: a current (faster divers, double pay), a blackout, a passing leviathan (more Driftborn), a silt storm (less air).
- **Daily dive.** One long seeded shift with every rule. Everyone gets the same divers that day. Share the emoji result card and keep your streak.
- **Supply locker** between shifts: station radio (divers wait longer), sonar buoy (auto ping), anglerfish plush (+30% credits) and a spare hull seal.
- **World leaderboard**, this week and all time, for the world or your own country. It falls back to a local board when offline.

### Checks and tells

| Shift | New check | What to do |
|---|---|---|
| 1 | Manifest | The name on the dive tag must be on tonight's manifest (one letter off counts as not listed). |
| 2 | Sub code | The sub code must match the code next to their name. |
| 3 | Decompression | At least depth ÷ 100 minutes. |
| 4 | **Sonar** | A Driftborn sends back two echoes. |
| 5 | Cargo | No item from tonight's banned list on the X-ray. |
| 6 | **Lamp** | A Driftborn's eyes shine in the light. |
| 7 | **Twin** | Everyone passes once a night; check the lock log. |
| 8 | **Bubbles** | A Driftborn's helmet bubbles sink. |
| 9 | **Thermal** | A Driftborn shows cold blue instead of warm orange. |
| 10 | **Pulse** | Under 40 bpm is not human. |

A Driftborn's papers always pass, and each one shows exactly one tell. Deny humans with bad papers, purge Driftborn, admit everyone else.

**Mistakes.** You have 3 hull seals; a shift without mistakes repairs one. A seal is lost for admitting bad papers, denying good papers, purging a human, or letting a Driftborn in. Denying a Driftborn or letting a human's air run out only breaks the combo (the Driftborn comes back later in the shift). Every mistake says what you should have checked.

**Pay.** Admit 10, deny 15, purge 25 credits. The combo grows by ×0.5 every 3 correct calls, up to ×4. Deciding early adds up to +50%. A Pearl Courier (gold suit, rare) tips ×3 when admitted correctly.

All of this is also in the in-game **How to play** screen, built from the same constants as the game (`src/game/data.ts`), so it can't drift out of date.

### Why it's hard to put down

The hooks are honest ones: there is no real money anywhere.

- Instant start, and a first shift that teaches by doing.
- Short shifts (about 1.5 to 2 minutes) with rising stakes, and a new rule or tell revealed before each one.
- A visible combo multiplier with a pop and a rising tone; a "record pace" line during play.
- Near-miss messages ("only 40 cr short of your record"), new-record celebrations, rank and "N more to pass #R" on the world board.
- A teaser of what the next shift unlocks, shown in the shop.
- Rare golden visitors, a weekly board reset, a daily streak, a shareable emoji card, and one tap (or R) for one more dive.

## Play

| | Keyboard | Touch |
|---|---|---|
| Admit / Deny / Purge | A / D / P (or X) | buttons |
| Sonar / Lamp / Thermal | S (or Q) / L / T | buttons |
| Manifest / Log / Rules | M / G / U | tabs |
| Pause | Esc | ❚❚ |
| Continue / one more dive | Enter, Space, R | buttons |

On phones in portrait the scene sits on top and the dive tag, manifest, log and rules share one tabbed panel below. Landscape phones get a compact two-panel layout.

## Development

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check, then a static site in dist/
```

Dev-only URL flags (stripped from production builds): `?shift=8` starts at a later shift, `?speed=4` speeds up the clock.

```
src/
  game/       rules, data and constants, visitor generation, judging, shifts and scoring (pure logic)
  scene/      three.js: the airlock (world.ts), procedural divers (diver.ts), shaders and particles (fx.ts)
  ui/         DOM helpers and the menu screens (how to play, leaderboard, settings)
  i18n/       14 locales; the compiler checks that every locale has every key
  net/        world leaderboard (Supabase REST, optional) and country detection
  audio.ts    WebAudio: synthesized sound effects, two original music tracks, ambience
  main.ts     HUD, game flow, input, main loop
```

### Adding a language

Copy `src/i18n/locales/en.ts` to `xx.ts`, translate it, and register it in `src/i18n/index.ts`. `npm run build` fails if any key is missing or extra.

## Design decisions

These were made without a review, so they are written down here to be easy to change.

- **Theme.** A deep-sea station and an airlock, so the "visitors at a door" loop gets a new look and new verbs: sonar echoes, a lamp, thermal view, sinking bubbles, a pulse monitor, a lock log. Names, places, the creatures (Driftborn), the station and the supervisor (Chief Vos) are all invented for this game.
- **Three verbs, not two.** Deny is for humans with bad papers; Purge is for Driftborn. That makes the "they look human" doubt a real decision, and a wrong purge costs a seal.
- **Fair impostors.** A Driftborn always has perfect papers and always exactly one tell, so every mistake is explainable. Twins only copy people who are on the manifest, so the twin tell never conflicts with the manifest rule.
- **Soft fails.** Denying a Driftborn costs only the combo, and the same copy returns later that shift. Being cautious is never punished as hard as being wrong.
- **Graphics.** Real-time three.js with physically based lights, ACES tone mapping, bloom, and a custom final pass (lens wobble, chromatic aberration, vignette, grain, thermal scanlines). Everything (station, divers, items, caustics, snow, bubbles, the creature outside the porthole) is built in code; there are no downloaded models, textures or fonts. Divers are stylized, made from primitives, so they stay readable and fast on phones.
- **Performance.** One shared geometry set, instanced bubbles, a pixel-ratio cap, and an automatic quality drop to "low" (no bloom, lower resolution) when the median frame time goes above about 22 ms. Graphics quality can also be set by hand.
- **Audio.** Everything is synthesized with WebAudio. Two original tracks written for this game, "Abyssal Drift" (menu, F minor, 86 bpm) and "Pressure" (shifts, D minor, 100 bpm, with intensity that follows the shift), plus a quiet ambience layer of hull creaks, distant calls and bubbles. Sound and music toggle separately.
- **Readable tells.** Tells that rely on sound or a quick glance also show up as text: the sonar echo count is printed on screen, and the pulse is printed in bpm next to the trace.
- **Shared Supabase project.** Every database object is prefixed `dl_`, so DEEPLOCK can share a free Supabase project with another game.

## Deploy (GitHub Pages)

1. Push to `main`.
2. Repository **Settings → Pages → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions → Variables**:
   - `VITE_PLAY_URL`: the full public address, `https://<user>.github.io/deeplock/` or `https://<your domain>/deeplock/`. It turns on the official copy guard, link previews and the canonical address. A malformed address stops the build;
   - `VITE_REPO_URL`: the repository address.
4. The workflow in `.github/workflows/deploy.yml` builds and publishes. After changing a variable, run it again from the Actions tab.

Custom domain: set it on the `<user>.github.io` repository only; the project sites then appear under it as `/<repo>/`.

## World leaderboard (optional, free)

Without configuration the game shows a local leaderboard. To turn on the global one:

1. Create a free project at [supabase.com](https://supabase.com), or reuse an existing one (all objects here start with `dl_`).
2. Open **SQL Editor → New query**, paste all of [`supabase/schema.sql`](supabase/schema.sql) and press **Run**. Running it again later is safe.
3. Copy the project URL, a **publishable** key (`sb_publishable_...`) and a **secret** key (`sb_secret_...`) from Settings → API Keys. The older `anon` and `service_role` keys work too while Supabase supports them.
4. Add repository secrets (Settings → Secrets and variables → Actions):
   - `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`: used by the game (the publishable key is public by design);
   - `SUPABASE_SERVICE_ROLE_KEY`: used only by the backup job. Never put it in the game or in `.env` files that get committed.

For local testing, copy `.env.example` to `.env.local` (git-ignored) and fill in the URL and publishable key.

Boards: world and the player's own country, each for this week and all time. The country comes from the request's IP on the server (only the two-letter code is stored), or from the browser's time zone if the server can't tell. Nothing is asked from the player.

### Anti-cheat

The browser can't write to the table. It can only call three database functions:

- `dl_start_run`: the server starts its own clock for the run;
- `dl_checkpoint_run`: after each shift, checks that the shift lasted as long as a shift lasts and that the credits are physically possible;
- `dl_submit_score`: final checks, then the score is stored.

The limits are hard physical limits from the rules, so no real player can pass them:

- a diver can't arrive faster than every 2.5 s (1.2 s gap + 1.6 s airlock cycle, rounded down);
- one diver is worth at most 624 cr: a golden admit (10 × 4) or a purge (25), × 2 current, × 1.3 plush, × 4 combo, × 1.5 instant answer;
- a shift lasts 75 + 4 × min(shift, 12) seconds of game time (the daily is 150 s), and the server allows for the current event, which shortens a shift to 70%.

Bot signals (answers faster than anyone can read, metronome-steady timing, scripted clicks, automated browsers) never delete a score: they hide it until you review it. Scores can't be edited or deleted through the API, and runs can't be submitted twice. A run that started while the server was unreachable is still kept, for review.

Review in the SQL editor:

```sql
select id, name, score, shift, country, flags, created_at from dl_scores where flagged order by score desc;
update dl_scores set flagged = false where id = 123;   -- approve
delete from dl_scores where id = 123;                  -- remove a cheater
```

No browser game can stop a determined cheater completely; this makes cheating slow, hard and visible.

### Backups and keep-alive

[`.github/workflows/backup.yml`](.github/workflows/backup.yml) downloads the whole `dl_scores` table every 3 days and keeps it as an artifact for 30 days; older copies are deleted automatically. Every copy is complete, so the newest one always has every record. The request also keeps the free project from going to sleep. A score that couldn't be sent (offline, server asleep) is kept on the player's device and sent on their next visit.

## Official copy guard

The official address comes from `VITE_PLAY_URL` (see Deploy); `src/config.ts` needs no editing unless the game is also embedded elsewhere, such as itch.io. On any other host the game shows a permanent "Unofficial copy, play the original" banner and never talks to the world leaderboard, so re-uploads can't use or pollute it. While the variable is empty the guard is off.

## License

**Source available, all rights reserved.** The code is public so you can read it and learn from it, but you may not re-host, redistribute, publish modified versions of, or commercially use the game without permission. Screenshots, videos and streams are welcome. See [LICENSE](LICENSE).

All names, places, subs and creatures in the game are fictional.
