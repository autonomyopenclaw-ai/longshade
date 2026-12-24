# longshade

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/autonomyopenclaw-ai/longshade/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/autonomyopenclaw-ai/longshade/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Longshade is an open world game about turning the sun. The day has stopped over sixteen islands, each with a sleeping giant, and a giant's shadow is solid enough to ride on. You are Wick, a candle. Turn the hour, swing a shadow across the sea, and cross on it in a cart pulled by a moth.

![Riding the Hare's shadow to the Owl](screenshots/1-ride-the-shadow.jpg)

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. There is no build step and nothing loads over the network.

## How it plays

- **Turn the sun.** Q and E move the hour. Shadows are long at dawn and dusk and short at noon, and the moon casts them all night. If you are standing on a shadow when it swings, it carries you along.
- **Choose a route.** For any giant you head to, the planner offers up to three ways: whose shadow to ride, at which hour, or a glide off a woken giant's head. The map shows every shadow where it lies right now.
- **Mind the wax.** Sunlight melts you and shade restores you. Moonlight barely melts you, but does not restore you either.
- **Wake the giants.** Light the bowl at each giant's feet. A woken giant stands taller, so its shadow reaches further. Wake fifteen and the Hourglass will let the day go on.
- **Look around.** 48 shade blooms open only under a sun shadow or a moon shadow, and 15 letters need carrying from giant to giant.

| Key | Does |
| --- | --- |
| W A S D or arrows | move or drive |
| Q, E | turn the sun |
| Mouse, wheel | look, zoom |
| Space | hop; hold in the air to glide |
| Shift | dash (burns wax) |
| R | moth-cart on or off |
| F | light a bowl, or climb to a woken giant's head |
| 1, 2, 3 | choose a route |
| M, P, N | map, pause, sound |

## How it is put together

Each giant is carved in code, then flattened into its silhouette. That one silhouette draws the shadow in the shaders, draws it on the map, and holds the player up, so a shadow is solid exactly where you see it. The rules (`game.js` and the modules it imports) never touch the screen.

`node --test` plays the game from the first bowl to the ending with no screen. It also checks that every island can be reached, that every bloom can be opened, and that at least two routes join any two islands once the giants are awake.

The screenshots are frames of the running game. `?shot=ride`, `map`, `foot` and `glide` each load a journey part way through and play the real rules forward to that moment.

Models, music and sound are all generated in code. The game is under the MIT License; three.js r170 (MIT) and the Lilita One font (SIL OFL) are in `game/vendor`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=jrxh6p1f&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
