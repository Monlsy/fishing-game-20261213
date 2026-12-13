# fishing-game-20261213

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Monlsy/fishing-game-20261213/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Monlsy/fishing-game-20261213/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Tidebreak Harbor is a 2D canvas fishing game built for make.fun's "Make the best fishing game" bounty. You have one day — dawn to dusk — on the old harbor pier. Walk the pier, hold Space to charge a cast, and drop your bobber where the fish are circling. When the "!" flashes, strike fast, then fight the fish on the line: hold to reel in, ease off before the tension gauge hits the red, and watch for the leap that tells you it is almost yours. Eight species swim the harbor, from Bluegill to the legendary Golden Koi, each worth coins by the kilo. Spend the day's catch at the tackle shop on better rods, stronger line, and lures that draw the rare ones — then see what the day was worth when the sun goes down.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. There is no build step: `game/` is plain static files, all art is drawn procedurally on canvas, and all sound is synthesized with WebAudio — the game makes zero network requests.

## Controls

- ← → or A / D — walk the pier
- Hold Space (or mouse button) — charge the cast, release to throw
- Space / click on "!" — strike the bite
- Hold Space (or mouse button) — reel in; let go to ease the tension
- B — tackle shop (between casts), 1 / 2 / 3 to buy rod, line, bait
- P — pause, M — mute

## How it plays

- The day runs 06:00 to 19:00 in about three minutes; dawn and dusk favour the rare fish.
- A bite comes after two nibbles — watch the bobber, not the clock.
- Tension lives in the green zone: reel through it and the line snaps; leave it slack and the fish slips off.
- Your best day's value is saved in the browser.
