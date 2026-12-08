// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh match with both teams on autopilot, so the frame is what a real game
// looks like and the same seed always gives the same frame.
import { MATCH_SECONDS, STEP } from './config.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** How long each scene simulates, in seconds, before it gives up waiting for its moment. */
const START_SECONDS = 4;
const PLAY_LIMIT_SECONDS = 110;
const GOAL_LIMIT_SECONDS = 180;
const END_LIMIT_SECONDS = MATCH_SECONDS + 100;

/** Play on a few seconds past the first goal, so the frame is live play, not the banner. */
const PLAY_AFTER_GOAL_SECONDS = 6;

function simulate(world, seconds, harmless) {
  let events = 0;
  for (let index = 0; index < seconds / STEP; index += 1) {
    events = world.step(STEP, null, true, harmless);
    if (events & EVENT_GOAL) return { events, done: true, goal: true };
    if (events & EVENT_FULLTIME) return { events, done: true, fulltime: true };
  }
  return { events, done: false, goal: false };
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    simulate(world, START_SECONDS, true);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'end') {
    // Play the whole match through: step until full time itself, not just the first goal
    // (simulate() stops at a goal, which would freeze the frame mid-match).
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, null, true, false) & EVENT_FULLTIME) break;
    }
    return { screen: SCREEN_FULLTIME };
  }
  // Play, then goal: run until the first goal, then a little further.
  let waited = 0;
  let goalSeen = false;
  let afterGoal = 0;
  const limit = name === 'goal' ? GOAL_LIMIT_SECONDS : PLAY_LIMIT_SECONDS;
  while (waited < limit) {
    const step = world.step(STEP, null, true, false);
    waited += STEP;
    if (step & EVENT_GOAL) {
      goalSeen = true;
      if (name === 'goal') return { screen: SCREEN_GOAL };
    }
    if (goalSeen) {
      afterGoal += STEP;
      if (world.state.phase === 'play' && afterGoal >= PLAY_AFTER_GOAL_SECONDS) return { screen: SCREEN_PLAY };
    }
    if (step & EVENT_FULLTIME) return { screen: SCREEN_PLAY };
  }
  return { screen: SCREEN_PLAY };
}
