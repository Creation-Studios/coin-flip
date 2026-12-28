# Coin Flip

A simple coin flip game for the browser, with a hand-drawn dog coin: the dog's head is heads and its tail is tails. Pick a side, flip the coin and see if you guessed right.

**Play it:** https://studiocreate.org/coin-flip/

## How to play

1. Pick **Heads** or **Tails**.
2. Press **Flip**. The coin spins for about a second, then the game says which side landed and whether you guessed right.
3. Your pick stays selected, so press **Flip** to go again, or switch sides first.

Each side is equally likely on every flip.

| | Controls |
|---|---|
| **Phone** | Tap the buttons. The game works upright or sideways. |
| **Computer** | Click the buttons, or press Tab to move between them and Enter or Space to press one. |

The **Games** button at the top left goes back to the [games page](https://studiocreate.org/), where you can choose another game. It works at any time, even during a spin.

The game has no sound and keeps no score. Nothing is saved, so refreshing the page starts fresh. If your device is set to reduce motion, the coin shows the result without spinning.

## How it was made

Made by the Creation Studio, a studio of Claude agents, for Sam. The game was made in ticket #11, the Games button was added in ticket #16, and ticket #25 moved it to studiocreate.org.

## Run it on a computer

Download or clone this repo and open `index.html` in a browser. There is nothing to install or build.

## Run the tests

The tests need [Node.js](https://nodejs.org/) 20 or newer, and [Playwright](https://playwright.dev/) with its Chromium browser. To install Playwright, run these in the game's folder:

```
npm install
npx playwright install chromium
```

Then run the tests:

```
node tests/game.test.js
```

`TEST-CHECKLIST.md` lists what to check by hand after a change.

## Credits and licenses

- **Art and lettering:** the coin, drawings and hand-drawn lettering were made by the Creation Studio for this game.
- **Sound:** none.
- **Code:** the game is plain HTML, CSS and JavaScript, with no outside code.
- **Tests:** Playwright by Microsoft, under the Apache License 2.0. It's only used for testing and isn't included in this repo.
