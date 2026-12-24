'use strict';

const GAMES_URL = 'https://creation-studios.github.io/';
const DEFAULT_FLIP_MS = 1000;
// With reduced motion there is no spin, only a pause long enough to see the old message clear.
const REDUCED_MOTION_MS = 400;

const game = document.querySelector('.game');
const message = document.querySelector('.message');
const choices = [...document.querySelectorAll('.choice')];
const flipButton = document.querySelector('.flip');
const gamesButton = document.querySelector('.games-button');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let pick = null;

// One fair random bit. It takes no input, so the pick and earlier results can't affect it.
function flipCoin() {
  const [byte] = crypto.getRandomValues(new Uint8Array(1));
  return byte & 1 ? 'tails' : 'heads';
}

// The spin length belongs to style.css, as --flip-time in s or ms.
function flipTime() {
  if (reducedMotion.matches) return REDUCED_MOTION_MS;
  const value = getComputedStyle(game).getPropertyValue('--flip-time').trim();
  const match = /^(\d*\.?\d+)(ms|s)$/.exec(value);
  if (!match) return DEFAULT_FLIP_MS;
  return Number(match[1]) * (match[2] === 's' ? 1000 : 1);
}

function isFlipping() {
  return game.dataset.state === 'flipping';
}

// Each part is [class name, text]. No parts leaves the message empty.
function showMessage(...parts) {
  message.replaceChildren(...parts.flatMap(([className, text], i) => {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    return i ? [' ', span] : [span];
  }));
}

function setState(state) {
  game.dataset.state = state;
  // Not the disabled attribute: that would drop keyboard focus during the spin.
  for (const button of [...choices, flipButton]) {
    button.setAttribute('aria-disabled', String(state === 'flipping'));
  }
}

function choose(side) {
  if (isFlipping() || side === pick) return;
  pick = side;
  for (const button of choices) {
    button.setAttribute('aria-pressed', String(button.dataset.pick === pick));
  }
  flipButton.disabled = false;
  setState('ready');
  showMessage(['message-hint', 'Press Flip.']);
}

function flip() {
  if (isFlipping() || !pick) return;
  const side = flipCoin();
  setState('flipping');
  game.dataset.side = side;
  showMessage();
  // A timer, not an animation event, so a flip always finishes, even in a background tab.
  setTimeout(() => land(side), flipTime());
}

function land(side) {
  setState('result');
  showMessage(
    ['message-side', side === 'heads' ? 'Heads.' : 'Tails.'],
    ['message-guess', side === pick ? 'You guessed right!' : 'You guessed wrong.'],
  );
}

for (const button of choices) {
  button.addEventListener('click', () => choose(button.dataset.pick));
}
flipButton.addEventListener('click', flip);
gamesButton.addEventListener('click', () => { location.href = GAMES_URL; });
// A held Enter key keeps pressing the button, which would start flip after flip.
flipButton.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && event.repeat) event.preventDefault();
});

// Some browsers remember a button's enabled state across a refresh.
flipButton.disabled = true;
