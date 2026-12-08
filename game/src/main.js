// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, goal, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_POST } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, ACTION_SHOOT, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? null;
  } catch {
    return null;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

/** The saved best line looks like "Best result: Garuda 3 – 1 Komodo": its margin, or null. */
function bestMargin(line) {
  if (line === null) return null;
  const match = /Garuda (\d+) – (\d+) Komodo/.exec(line);
  if (match === null) return null;
  return Number.parseInt(match[1], 10) - Number.parseInt(match[2], 10);
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { best: readBest(), muted: true });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // One-shot shoot/pass presses, taken once per frame and spent on the next world step.
  let pendingShoot = false;
  let pendingPass = false;
  let pendingTarget = null;

  // Screen readers (and anyone watching the page's text) hear the screen changes and goals.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.click();
    world.reset();
    accumulator = 0;
    pendingShoot = false;
    pendingPass = false;
    screen = SCREEN_PLAY;
    announce('Playing. Garuda versus Komodo, two minutes.');
  }

  function endGame() {
    screen = SCREEN_FULLTIME;
    audio.whistle(3);
    const margin = world.state.scoreHome - world.state.scoreAway;
    if (margin > 0) {
      const prev = bestMargin(best);
      if (prev === null || margin > prev) {
        best = `Best result: Garuda ${world.state.scoreHome} – ${world.state.scoreAway} Komodo`;
        saveBest(best);
      }
    }
    announce(`Full time. Garuda ${world.state.scoreHome}, Komodo ${world.state.scoreAway}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) {
      screen = SCREEN_GOAL;
      audio.goal();
      const scorer = world.state.goalTeam === 0 ? 'Garuda' : 'Komodo';
      announce(`Goal for ${scorer}! ${world.state.scoreHome} to ${world.state.scoreAway}.`);
    } else if (events & EVENT_FULLTIME) {
      endGame();
    } else if (events & EVENT_KICK) {
      audio.kick(0.7);
    } else if (events & EVENT_POST) {
      audio.bounce();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_SHOOT) pendingShoot = true;
    if (actions & ACTION_PASS) {
      pendingPass = true;
      const target = input.takePassTarget();
      if (target !== null) pendingTarget = target;
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_FULLTIME || screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_FULLTIME)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null, true, true);
      return;
    }
    if (screen !== SCREEN_PLAY && screen !== SCREEN_GOAL) return;
    const command = {
      vector: input.vector(),
      sprint: input.sprinting(),
      shoot: pendingShoot,
      pass: pendingPass,
      passX: pendingTarget === null ? undefined : pendingTarget.x,
      passY: pendingTarget === null ? undefined : pendingTarget.y,
    };
    pendingShoot = false;
    pendingPass = false;
    pendingTarget = null;
    const events = world.step(STEP, command, false, false);
    if (world.state.phase === 'goal' && screen === SCREEN_PLAY) screen = SCREEN_GOAL;
    else if (world.state.phase === 'play' && screen === SCREEN_GOAL) screen = SCREEN_PLAY;
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_GOAL) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_GOAL)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, { best, muted: audio.isMuted() });
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Garuda Cup. Press Enter to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
