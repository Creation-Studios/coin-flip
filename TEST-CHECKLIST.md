# Coin Flip: test checklist

Go through the whole list after every change, however small. Play the real game as well as running the automated tests. Add new features and fixed bugs here. Never remove or weaken an item to make a test pass.

**Automated tests:** `node tests/game.test.js` (needs Playwright). They don't replace playing the game.

For each run, write down the exact version, the browsers used, and anything that couldn't be checked.

## Playing the game

- [ ] **1.** Heads or Tails can be picked, and the current pick is marked by more than color.
- [ ] **2.** Flip can't be used until a side is picked.
- [ ] **3.** After every flip, words on the screen name the side that landed.
- [ ] **4.** After every flip, words on the screen say whether the guess was right.
- [ ] **5.** All four combinations of pick and result show the correct message.
- [ ] **6.** 20 flips in a row work without refreshing.
- [ ] **7.** The pick can be changed between flips, and the next result is judged against the new pick.

## Fairness

- [ ] **8.** Each flip makes one random choice with two equally likely results.
- [ ] **9.** The code that chooses the result doesn't use the pick or any earlier result.
- [ ] **10.** In 10,000 automated flips, heads lands between 4,800 and 5,200 times.

## Feel and agreement

- [ ] **11.** The result shows within 1.5 seconds of pressing Flip.
- [ ] **12.** The coin face, the side in words and the right or wrong message agree after every flip in a 20-flip run.
- [ ] **13.** Tapping Flip 10 times quickly during a spin gives one result and starts no extra flip.
- [ ] **14.** Pressing Heads or Tails during a spin changes neither the pick nor the result.
- [ ] **15.** No earlier result message is visible while the coin is spinning.
- [ ] **16.** Refreshing during a spin returns to the opening screen with no error.
- [ ] **17.** Switching to another tab during a spin and coming back shows a finished, matching result.

## Screens and controls

- [ ] **18.** At 320×568, 390×844 and 667×375 (sideways), the coin, buttons and message fit without scrolling or overlapping.
- [ ] **19.** At 1920×1080 and 2560×1080, everything fits without scrolling, and the coin and buttons aren't stretched.
- [ ] **20.** A full round can be played by touch alone, by mouse alone and by keyboard alone.
- [ ] **21.** With the keyboard, it is always visible which button is selected.
- [ ] **22.** Every button is at least 44×44 pixels, and all text has a contrast of at least 4.5 to 1.
- [ ] **23.** With reduced motion on, the coin doesn't spin and the result is still shown.
- [ ] **24.** A round can be completed in a phone-size browser and a computer-size browser.

## Simple and free

- [ ] **25.** The only controls are these four: Back to games (shown as "Games"), Heads, Tails and Flip, all on one screen.
- [ ] **26.** There is no score, streak, history, betting, theme choice, account, sharing, settings or sound.
- [ ] **27.** The game makes no requests to other sites and uses no paid service or asset. Pressing the Games button is the only thing that opens another site, and it opens only the games hub.
- [ ] **28.** Automated tests cover picking, flipping, the result and flipping again, and they all pass.
- [ ] **29.** This folder holds only the game, its tests, this checklist and `README.md`. No samples, screenshots or installed test tools.

## Details that are easy to break

- [ ] **A. Dog coin:** heads shows a dog's head and tails shows a dog's tail. With the words covered, each is recognizable at 320×568 and 390×844.
- [ ] **B. Switching sides after a result:** the old message clears at once, and the coin stays as it landed. Pressing the side already picked changes nothing.
- [ ] **C. Reduced motion, same result twice:** the old message visibly clears for a moment before the new one appears.
- [ ] **D. Keyboard focus:** it stays on Flip during and after a spin, so Flip can be pressed again straight away.
- [ ] **E. Opening screen:** the coin shows heads, with the "Pick a side." line and no result message.
- [ ] **F. Holding Enter or Space on Flip:** gives one flip, not flip after flip. Letting go and pressing again flips again.
- [ ] **G. Trying to break it:** double-clicking Flip, leaving the page and coming back, and turning the phone during a spin all leave the game working, with the coin and words agreeing.

## Games button, back to the games hub (#16)

- [ ] **30.** A button showing a back arrow and "Games" is at the top left. Its screen reader name is "Back to games".
- [ ] **31.** Pressing it opens exactly `https://creation-studios.github.io/` in the same tab, with no question and no new tab.
- [ ] **32.** It works on opening, after a pick, during a spin and after a result, each by touch, by mouse, and by keyboard with Enter and with Space.
- [ ] **33.** The hub address appears only once in the game's code, not counting tests or the README.
- [ ] **34.** The button is at least 44×44 pixels, its "G" is at least 11 pixels tall, and its contrast is at least 4.5 to 1.
- [ ] **35.** At every size in items 18 and 19, the button is fully visible and overlaps nothing, and the page doesn't scroll. During a spin at 667×375, the drawn coin doesn't touch it, and a press anywhere on the button still works.
- [ ] **36.** Tab reaches the button first, and its focus ring shows.
- [ ] **37.** With a slow hub, holding Enter, then separately holding Space, on the button opens the hub once each time.
- [ ] **38.** Leaving during a spin and then pressing browser Back gives a working game, with the coin and words agreeing.
- [ ] **39.** Turning the phone during play and during a spin leaves the button in place and still working.
- [ ] **40.** On the real hub, both games can be chosen, and each opens.
- [ ] **41.** Look at pictures of 280×653, 320×640, 320×700 and 360×800 against the wording below. At 280×653 the button's word and the title are only about 2 pixels apart.

> **Known and accepted (#16).** Not a failure. Recheck that it hasn't become worse.
> On narrow, tall screens outside item 18, the Games button's box overlaps the title's box: about 6 px at 320×640, 10 px at 320×700 and 0.5 px at 360×740 to 360×800. At 320×640 and 320×700, the keyboard focus ring also crosses the edge of the title's "C".
> It is a failure if the drawn words touch, either one can't be read, a press on the button is lost, or the boxes overlap at any size in item 18 or 19.
