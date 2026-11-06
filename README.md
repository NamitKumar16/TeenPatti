# Teen Patti table

A casino-style chip table for playing Teen Patti with real cards. Bring the deck, and the app handles the chips, the pot and who owes whom, in rupees.

It doesn't deal cards or read hands. Players look at their own cards and tell the app who won.

## Run it

Open `index.html` in a browser. There is nothing to install or build, and it works offline.

The game runs on one shared device at the table. Players don't connect from their own phones.

## Features

- **Table setup:** 2 to 10 players, with your choice of boot and starting chips.
- **Betting:** blind, chaal, raise, pack, show and side show, with the blind and seen amounts always on screen.
- **Two betting styles:** every bet doubles, or chaal or raise.
- **Optional limits:** blind turns, stake cap and pot limit.
- **Short on chips:** go all-in, borrow from another player, or add chips, even mid-round.
- **Ledger:** standings, open loans, round history and a "who pays whom" list for settling up.
- **Undo:** goes back up to 60 moves, even after a pot has been awarded.
- **Sound:** chip and card recordings plus generated effects, with an on/off switch.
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
| `app.js` | Clicks, saving, animation and sound cues |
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
| Limelight font | [Google Fonts](https://fonts.google.com/specimen/Limelight) | SIL Open Font License |
