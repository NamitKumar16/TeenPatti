# Teen Patti table

A 3D chip table for playing Teen Patti with real cards, set on dark water on Diwali night. Bring the deck, and the app handles the chips, the pot and who owes whom, in rupees.

It doesn't deal cards or read hands. Players look at their own cards and tell the app who won.

## Run it

Open `index.html` in a browser. There is nothing to install or build, and it works offline.

The 3D scene needs WebGL 2. Without it, or on a device too slow to run it, the app switches to a flat table with the same game.

The game runs on one shared device at the table. Players don't connect from their own phones.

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
| `assets/` | Textures, card back and font |

## Tests

Tests need [Node.js](https://nodejs.org) and take about a minute:

```sh
node test.js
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
