# DEEPLOCK

You run the night airlock of Marrow Station, 3,400 metres under the sea. Divers come in one by one. Most are tired
crew who want a hot meal. Some are Driftborn: copies of real people whose papers are perfect and who give themselves
away in one small way. Let them in, send them back, or flood the lock, before their air runs out.

![A diver in a white suit stands in the airlock](docs/airlock.webp)

A 3D game for the browser, on computers and phones. Station, divers, sounds and music are all made by code.

## Rules

Every shift adds one check:

| Shift | Check         | What to look for                                            |
| ----- | ------------- | ----------------------------------------------------------- |
| 1     | Manifest      | The name on the tag is on tonight's list, letter for letter |
| 2     | Sub code      | It matches the code next to the name                        |
| 3     | Decompression | At least depth ÷ 100 minutes                                |
| 4     | Sonar         | A Driftborn sends back two echoes                           |
| 5     | Cargo         | Nothing from the banned list on the X-ray                   |
| 6     | Lamp          | The eyes of a Driftborn shine                               |
| 7     | Twin          | Nobody comes through twice in a night; see the log          |
| 8     | Bubbles       | The bubbles of a Driftborn sink                             |
| 9     | Thermal       | A Driftborn is cold blue                                    |
| 10    | Pulse         | Under 40 beats a minute is not human                        |

Send back people with bad papers, flood the lock on Driftborn, let in everyone else. There are three hull seals, and a
serious mistake costs one. From shift 11 the shifts go on without end. The daily dive is the same for everyone.

## Controls

|                         | Keyboard        | Touch   |
| ----------------------- | --------------- | ------- |
| Admit, deny, purge      | A, D, P or X    | buttons |
| Sonar, lamp, thermal    | S or Q, L, T    | buttons |
| Manifest, log, rules    | M, G, U         | tabs    |
| Pause                   | Esc             | ❚❚      |
| Continue, one more dive | Enter, Space, R | buttons |

## Run

```
npm install
npm run dev
npm run build
```

While developing, `?shift=8` starts at a later shift and `?speed=4` speeds up the clock.

| Folder         | What is inside                                 |
| -------------- | ---------------------------------------------- |
| `src/game`     | rules, visitors, judging, shifts and scoring   |
| `src/scene`    | the airlock, the divers, shaders and particles |
| `src/ui`       | menus                                          |
| `src/i18n`     | texts; the build stops if one is missing       |
| `src/net`      | world leaderboard                              |
| `src/audio.ts` | sound effects and two tracks of music          |

English, Spanish, Portuguese, French, German, Italian, Russian, Turkish, Chinese, Japanese, Korean, Hindi,
Indonesian and Arabic.

The world leaderboard is optional. [docs/server.md](docs/server.md) tells how to publish the game and switch it on.

## Licence

All rights reserved. You may read the code and learn from it. Hosting the game elsewhere, publishing changed versions
and commercial use need permission. Screenshots, videos and streams are welcome. See [LICENSE](LICENSE).
