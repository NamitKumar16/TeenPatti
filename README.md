# Teen Patti table

A 3D chip table for playing Teen Patti with real cards, set on dark water on Diwali night. Bring the deck, and the app handles the chips, the pot and who owes whom, in rupees.

There are two ways to play. With real cards, everyone shares one device and tells the app who won. Online, the app deals, each player sees only their own cards on their own device, and it finds the winner.

## Run it

Open `index.html` in a browser. There is nothing to install or build, and it works offline.

The 3D scene needs WebGL 2. Without it, or on a device too slow to run it, the app switches to a flat table with the same game.

That is the real-card table, on one shared device.

## Play online on this computer

```sh
node server.js
```

It prints a private host link. Open it to create a room, then share the room ID. Only someone with the host link can create rooms. This local server answers only to this computer, and rooms are lost when it stops. For friends elsewhere, put it on Cloudflare.

To try it alone, open the player link in a second browser or a private window for each extra player.

- The host picks a game before each round: normal, or one of 30 variations such as 21 Burst, Thumka, Waterfall, Khush Na Khush, Muflis and AK47.
- Everyone then sees the rules of that game. The cards are dealt when all are ready, or after 1 minute.
- The host deals and also plays. Everyone else joins with the room ID and their name.
- Cards are dealt and kept on the server. A player's screen only gets their own cards, plus hands on show or in their own side show.
- A turn lasts 2 minutes, then the player packs. A player who has lost the connection gets 20 seconds. Reloading keeps your seat.
- Your cards appear big, then move to your corner. Tap them to see them big again.
- After a side show or a show, everyone allowed to see the cards gets up to 15 seconds and a sentence on why that hand won.
- A player who runs out of chips can add more, or someone can lend them some, and play goes on in the same room.
- Friends can join at any time with the same room ID, and get cards from the next round.

## Put it on Cloudflare

The free plan is enough. A static host such as Vercel or GitHub Pages can only run the real-card table, because online play needs the server.

1. In the [Cloudflare dashboard](https://dash.cloudflare.com), open **Workers & Pages**, choose **Create application**, then **GitHub**, and pick this repository.
2. Name it `teen-patti`, the same as in `wrangler.jsonc`. Leave the build command empty and the deploy command as `npx wrangler deploy`. Choose **Save and Deploy**.
3. Open the Worker's **Settings**, then **Variables and Secrets**. Add a **Secret** named `HOST_KEY` with a long random value of letters and numbers, and deploy. Until this is set, nobody can create a room.
4. Your private host link is the site address followed by `/#host=` and that value. Friends use the plain address and a room ID.

Every change on GitHub's main branch deploys again by itself. Rooms are kept through restarts, and a room nobody has used for 30 days is deleted the next time the server starts up.

The agreed rules, and the games still to be added, are in `docs/online-rules.md`.

## Speed

The 3D scene draws up to 60 frames a second while something moves and about 20 when only the lamps flicker. Weaker graphics chips start with a lighter scene. If that is still too slow, the picture gets less sharp, and in the end the app switches to the flat table.

## The table

- **Lamps:** each player has a diya. It flares on their turn, goes out in smoke when they pack, and lights as you type their name during setup.
- **Rangoli:** every move draws a ring in that player's colour, so each round makes its own pattern. The Ledger keeps them all, and you can save any of them as a picture.
- **Chips:** bets are tossed into the pot with real physics. The size of the pile follows the bets, and the exact amount is always written on screen.
- **Raises and all-ins:** sparks shoot up beside the player and a wave of their colour runs across the table. The sky glows brighter as the pot grows.
- **Winning:** the chips fly to the winner, the lights go down, a mirror ball drops in, and the table turns into a disco: lasers, a light-up dance floor, confetti, fireworks shaped like card suits, and a skyline that dances to the beat. It runs about 10 to 14 seconds, longer for bigger pots. Tap the table to skip it, or just deal the next round.
- **Reduced motion:** if your device asks for less motion, moves happen instantly and the fireworks and disco stay off. The disco pulses twice a second, so turn this on for anyone sensitive to flashing lights.

## Features

- **Table setup:** 2 to 10 players, with your choice of boot and starting chips.
- **Betting:** blind, chaal, raise, pack, show and side show, with the blind and seen amounts always on screen.
- **Two betting styles:** every bet doubles, or chaal or raise.
- **Optional limits:** blind turns, stake cap and pot limit.
- **Short on chips:** go all-in, borrow from another player, or add chips, even mid-round.
- **Ledger:** standings, open loans, round history and a "who pays whom" list for settling up.
- **Undo:** goes back up to 60 moves, even after a pot has been awarded.
- **Sound:** chip and card recordings, a generated tanpura drone that brightens as the pot grows, a dhol-and-sitar disco track for wins, and fireworks, with an on/off switch.
- **Screen stays on** during a game, in browsers that support it.
- **Saving:** every move is saved in the browser, so a reload picks up where you left off.

## House rules used

Teen Patti rules vary by table, and sources disagree on some of these. This is how the app plays:

- Blind players pay the stake. Seen players pay double the stake.
- A show needs exactly 2 players left and costs your normal bet. Tied hands split the pot.
- A side show costs your normal bet and is asked of the previous player, who must also be seen. On a tie, the player who asked packs. By default it must be accepted, which you can turn off under Rules.
- An all-in player wins the pot so far plus a match from each player who stays. Bets above that form a side pot.
- If only one player still has chips to bet, they must match the all-in or pack before the cards are shown.
- Loans count towards Settle up whether or not they are repaid at the table.

## Saved games

Games are stored in the browser's `localStorage`, so a game stays in the browser where you played it. You lose it if you clear browsing data, or when you close a private window. Moving or renaming the folder may also start a fresh game, because the browser can treat it as a new page.

**Start a new game** in the Ledger clears the current game, after a confirmation.

## Project layout

| File | What it does |
| --- | --- |
| `engine.js` | Game rules and chip accounting, with no browser code |
| `view.js` | Turns the game state into HTML |
| `app.js` | Clicks, saving, starting the 3D scene and sound cues |
| `rangoli.js` | Draws a round's moves as a rangoli |
| `world.js` | The 3D scene: table, lamps, chips, cards, water and camera |
| `shaders.js` | GPU code for the sky, water, flames, smoke, fireworks and powder |
| `vendor/` | Three.js 0.188.0 and Rapier 0.21.0, bundled so they load from a folder |
| `audio.js` | Plays the sounds and generates the effects |
| `sfx-data.js` | Generated file with the sound clips embedded |
| `styles.css` | All styling |
| `test.js` | Engine tests, including random-play checks that chips always balance |
| `online.html`, `online.js` | The online page and its connection to the server |
| `cards.js` | Shuffling and hand ranking |
| `games.js` | The variations: cards dealt, jokers, and who wins |
| `room.js` | One online room: who may do what, turn timer, and who sees which cards |
| `lobby.js` | Who is connected to which room, shared by both servers |
| `server.js` | Local server for the online game |
| `worker.js`, `wrangler.jsonc`, `_headers` | The same online game on Cloudflare, its settings and page headers |
| `test-online.js`, `test-games.js` | Online and variation tests, including checks that no hidden card reaches another player |
| `assets/` | Textures, card back and font |

## Tests

Tests need [Node.js](https://nodejs.org):

```sh
node test.js
node test-online.js
node test-games.js
```

They cover the engine and check that every screen renders. They don't run in a real browser, so check sound, animation and layout by hand.

## Credits

| Asset | Source | Licence |
| --- | --- | --- |
| Cloth and leather textures | [Poly Haven](https://polyhaven.com) | CC0 |
| Chip and card sounds | [Casino Audio by Kenney](https://kenney.nl/assets/casino-audio) | CC0 |
| Card back | "Card back 01" by David Bellot, via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Card_back_01.svg) | LGPL |
| Yatra One and Mukta fonts | [Google Fonts](https://fonts.google.com/specimen/Yatra+One) | SIL Open Font License |
| Three.js | [threejs.org](https://threejs.org) | MIT |
| Rapier physics | [rapier.rs](https://rapier.rs) | Apache 2.0 |

## Skills used

Built with [Claude Code](https://claude.com/claude-code), using these skills. They are not needed to run the app.

- **3D scene:** `threejs-aaa-graphics-builder` from [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills), `threejs-performance` from [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills), and `threejs-lighting-and-gi`, `threejs-shadow-systems`, `threejs-procedural-materials`, `threejs-visual-validation` from [scottstts/Threejs-Awesome-Graphics-Agent-Skills](https://github.com/scottstts/Threejs-Awesome-Graphics-Agent-Skills)
- **Look and layout:** `frontend-design`, `ui-craft` (with its `animate`, `bolder`, `delight`, `polish` and `harden` passes), `ui-ux-pro-max`, `design-taste-frontend`, `high-end-visual-design`, `hallmark`, `unslop-ui`, `refactoring-ui`, `better-interface`, `better-ui`, `better-layout`, `better-colors`, `better-typography`, `better-writing`
- **Motion:** `animate`, `better-motion`, `improve-animations`, `animation-performance`
- **Phones, accessibility and checks:** `mobile-native`, `better-accessibility`, `web-design-guidelines`, `fix-layout-shift`, `break-ui`
- **Planning and testing:** `brainstorming`, `test-driven-development`
