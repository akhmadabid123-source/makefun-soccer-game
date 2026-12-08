// The game's rules and state, with no drawing and no browser in it: two five-a-side teams,
// ball physics, possession and tackling, AI for every player the human does not control,
// goals, the match clock and kickoffs. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react (sound, announcements) without the world
// knowing about screens or sound. The press logic sorts each team's players every step;
// everything else reuses the pools made in createWorld.
import { AI, BALL, FORMATION, GOAL, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAM_AWAY, TEAM_HOME } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICK = 4;
export const EVENT_POST = 8;

const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where a team's goal is, and which way it attacks: home attacks right (+1). */
function goalX(team) {
  return team === 0 ? PITCH.x + PITCH.width : PITCH.x;
}
function ownGoalX(team) {
  return team === 0 ? PITCH.x : PITCH.x + PITCH.width;
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    const def = team === 0 ? TEAM_HOME : TEAM_AWAY;
    for (let i = 0; i < FORMATION.length; i += 1) {
      const spot = FORMATION[i];
      const fx = team === 0 ? spot.x : 1 - spot.x;
      players.push({
        team,
        role: spot.role,
        num: i + 1,
        color: def.color,
        dark: def.dark,
        trim: def.trim,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        fx: def.attack,
        fy: 0,
        homeX: PITCH.x + fx * PITCH.width,
        homeY: PITCH.y + spot.y * PITCH.height,
        cooldown: 0,
        shield: 0,
      });
    }
  }
  const ball = { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, owner: -1, lastTouch: 0 };
  const state = {
    players,
    ball,
    scoreHome: 0,
    scoreAway: 0,
    clock: MATCH_SECONDS,
    phase: 'kickoff',
    phaseTimer: 0.8,
    goalTeam: -1,
    controlled: -1,
    elapsed: 0,
    steps: 0,
  };

  function placeFormation(kickoffTeam) {
    for (const p of players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.fx = p.team === 0 ? 1 : -1;
      p.fy = 0;
      p.cooldown = 0;
      p.shield = 0;
    }
    // The kicking team's forward starts on the centre spot with the ball.
    const kicker = players[kickoffTeam * FORMATION.length + 4];
    kicker.x = CENTRE.x;
    kicker.y = CENTRE.y;
    ball.x = CENTRE.x;
    ball.y = CENTRE.y;
    ball.vx = 0;
    ball.vy = 0;
    ball.owner = players.indexOf(kicker);
    ball.lastTouch = kickoffTeam;
    // A kickoff is not a free tackle: the carrier keeps the ball briefly.
    kicker.shield = 0.8;
  }

  function kickoff(team) {
    placeFormation(team);
    state.phase = 'kickoff';
    state.phaseTimer = 0.8;
    state.goalTeam = -1;
  }

  function reset() {
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.clock = MATCH_SECONDS;
    state.elapsed = 0;
    kickoff(0);
  }

  /** The home outfielder nearest the ball: the human's player, with a little stickiness. */
  function pickControlled() {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      if (p.team !== 0 || p.role === 'GK') continue;
      const d = distance(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (state.controlled >= 0 && state.controlled !== best) {
      const cur = players[state.controlled];
      const curD = distance(cur.x, cur.y, ball.x, ball.y);
      if (curD < bestD + 30) return state.controlled;
    }
    if (ball.owner >= 0 && players[ball.owner].team === 0 && players[ball.owner].role !== 'GK') return ball.owner;
    return best;
  }

  function shootAt(player, tx, ty, speed) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const len = Math.hypot(dx, dy) || 1;
    const spread = (random() - 0.5) * 0.12;
    const angle = Math.atan2(dy, dx) + spread;
    ball.vx = Math.cos(angle) * speed;
    ball.vy = Math.sin(angle) * speed;
    ball.owner = -1;
    ball.lastTouch = player.team;
    player.cooldown = 0.25;
  }

  function passTo(player, mate) {
    const dx = mate.x - player.x;
    const dy = mate.y - player.y;
    const len = Math.hypot(dx, dy) || 1;
    // Lead the receiver slightly along their movement.
    const lead = 0.35;
    const tx = mate.x + mate.vx * lead;
    const ty = mate.y + mate.vy * lead;
    const tl = Math.hypot(tx - player.x, ty - player.y) || 1;
    const speed = Math.min(BALL.passSpeed, 260 + len * 1.1);
    ball.vx = ((tx - player.x) / tl) * speed;
    ball.vy = ((ty - player.y) / tl) * speed;
    ball.owner = -1;
    ball.lastTouch = player.team;
    player.cooldown = 0.25;
  }

  /** The most open teammate in a rough direction (dx, dy): best aligned, then nearest. */
  function bestMate(player, dx, dy) {
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== player.team || mate === player) continue;
      const mx = mate.x - player.x;
      const my = mate.y - player.y;
      const len = Math.hypot(mx, my);
      if (len < 1) continue;
      const align = (mx * dx + my * dy) / len;
      const open = 1 / (1 + nearestRival(mate.x, mate.y, mate.team));
      const score = align * 2 + open - len / 900;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function nearestRival(x, y, team) {
    let best = Infinity;
    for (const p of players) {
      if (p.team === team) continue;
      best = Math.min(best, distance(p.x, p.y, x, y));
    }
    return best;
  }

  function nearestTeammateToBall(team, skipGk) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== team) continue;
      if (skipGk && p.role === 'GK') continue;
      const d = distance(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  /** Where an AI player wants to be, and how fast: returns {x, y, speed}. */
  function aiTarget(p) {
    const attackX = goalX(p.team);
    const defendX = ownGoalX(p.team);
    const ballNearOwnGoal = (p.team === 0 ? ball.x < PITCH.x + PITCH.width * 0.35 : ball.x > PITCH.x + PITCH.width * 0.65);
    if (p.role === 'GK') {
      const gx = defendX + (p.team === 0 ? 16 : -16);
      const gy = clamp(CENTRE.y + (ball.y - CENTRE.y) * 0.55, CENTRE.y - GOAL.halfHeight - 30, CENTRE.y + GOAL.halfHeight + 30);
      // Rush a loose ball that is rolling toward the goal.
      if (ball.owner === -1 && distance(p.x, p.y, ball.x, ball.y) < AI.keeperRange) return { x: ball.x, y: ball.y, speed: PLAYER.walkSpeed };
      // A shot is coming: sprint to where it crosses the goal line, when it can be reached.
      if (ball.owner === -1) {
        const lineX = defendX;
        const toward = p.team === 0 ? ball.vx < -250 : ball.vx > 250;
        if (toward) {
          const t = (lineX - ball.x) / ball.vx;
          if (t > 0.05 && t < 0.9) {
            const crossY = ball.y + ball.vy * t;
            if (Math.abs(crossY - CENTRE.y) < GOAL.halfHeight + 16) {
              const reach = distance(p.x, p.y, gx, crossY) / PLAYER.sprintSpeed;
              if (reach < t + 0.08) return { x: gx, y: clamp(crossY, CENTRE.y - GOAL.halfHeight, CENTRE.y + GOAL.halfHeight), speed: PLAYER.sprintSpeed };
            }
          }
        }
      }
      return { x: gx, y: gy, speed: PLAYER.walkSpeed * 0.9 };
    }
    // The carrier drives at the goal, weaving toward the far post; the keeper stands still
    // with it and lets aiWithBall pass it out at once.
    if (ball.owner >= 0 && players[ball.owner] === p) {
      if (p.role === 'GK') return { x: p.x, y: p.y, speed: 0 };
      const weave = p.num % 2 === 0 ? 46 : -46;
      return { x: attackX + (p.team === 0 ? -70 : 70), y: clamp(CENTRE.y + weave, PITCH.y + 40, PITCH.y + PITCH.height - 40), speed: PLAYER.sprintSpeed };
    }
    if (ball.owner >= 0 && players[ball.owner].team !== p.team) {
      // Press the carrier: the nearest outfielder chases, the next one helps when close —
      // and both sprint when the carrier is already in the final third.
      const carrier = players[ball.owner];
      const inThird = distance(carrier.x, carrier.y, ownGoalX(p.team), CENTRE.y) < 340;
      const mates = players.filter((m) => m.team === p.team && m.role !== 'GK');
      const sorted = [...mates].sort((a, b) => distance(a.x, a.y, carrier.x, carrier.y) - distance(b.x, b.y, carrier.x, carrier.y));
      if (sorted[0] === p) return { x: carrier.x, y: carrier.y, speed: PLAYER.sprintSpeed };
      if (sorted[1] === p && (inThird || distance(p.x, p.y, carrier.x, carrier.y) < 280)) return { x: carrier.x, y: carrier.y, speed: inThird ? PLAYER.sprintSpeed : PLAYER.walkSpeed };
    }
    if (ball.owner === -1) {
      const chaser = nearestTeammateToBall(p.team, true);
      if (chaser === p) return { x: ball.x, y: ball.y, speed: PLAYER.sprintSpeed };
    }
    const t = p.role === 'DF' ? 0.3 : p.role === 'MF' ? 0.52 : 0.72;
    const anchorX = defendX + (ball.x - defendX) * t;
    // Hold a goal-side shape, tracking the ball's height enough to cover the middle
    // without both defenders collapsing onto one spot.
    const anchorY = p.homeY + (ball.y - p.homeY) * 0.7;
    if (p.role === 'FW' && ball.owner >= 0 && players[ball.owner].team === p.team) {
      // Make a run beyond the ball toward the goal.
      return { x: attackX + (p.team === 0 ? -140 : 140), y: clamp(ball.y + (p.team === 0 ? 90 : -90) * (p.num % 2 === 0 ? 1 : -1), PITCH.y + 30, PITCH.y + PITCH.height - 30), speed: PLAYER.walkSpeed };
    }
    if (ballNearOwnGoal && p.role === 'DF') return { x: anchorX, y: anchorY, speed: PLAYER.walkSpeed };
    return { x: anchorX, y: anchorY, speed: PLAYER.walkSpeed * 0.85 };
  }

  function aiWithBall(p) {
    const attackX = goalX(p.team);
    const distGoal = distance(p.x, p.y, attackX, CENTRE.y);
    // The facing-to-goal angle, wrapped to [-PI, PI] so a shot down the left wing (where
    // the angles sit near +PI and -PI) is judged the same as one down the right.
    let angle = Math.atan2(CENTRE.y - p.y, attackX - p.x) - Math.atan2(p.fy, p.fx);
    if (angle > Math.PI) angle -= 2 * Math.PI;
    if (angle < -Math.PI) angle += 2 * Math.PI;
    angle = Math.abs(angle);
    const pressure = nearestRival(p.x, p.y, p.team);
    if (p.role === 'GK') {
      const mate = bestMate(p, attackX - p.x, CENTRE.y - p.y);
      if (mate !== null) {
        passTo(p, mate);
        return EVENT_KICK;
      }
      return 0;
    }
    if (distGoal < AI.shootRange && angle < 1.0) {
      const aimY = CENTRE.y + (random() - 0.5) * GOAL.halfHeight * 1.4;
      shootAt(p, attackX, aimY, BALL.shotSpeed * (0.85 + random() * 0.3));
      return EVENT_KICK;
    }
    if (pressure < 55) {
      const mate = bestMate(p, attackX - p.x, CENTRE.y - p.y);
      if (mate !== null) {
        passTo(p, mate);
        return EVENT_KICK;
      }
    }
    return 0;
  }

  function movePlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const len = Math.hypot(dx, dy);
    let wantX = 0;
    let wantY = 0;
    if (len > 4) {
      wantX = (dx / len) * speed;
      wantY = (dy / len) * speed;
      p.fx = dx / len;
      p.fy = dy / len;
    }
    p.vx += clamp(wantX - p.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
    p.vy += clamp(wantY - p.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
    p.x = clamp(p.x + p.vx * dt, PITCH.x + PLAYER.radius * 0.5, PITCH.x + PITCH.width - PLAYER.radius * 0.5);
    p.y = clamp(p.y + p.vy * dt, PITCH.y + PLAYER.radius * 0.5, PITCH.y + PITCH.height - PLAYER.radius * 0.5);
    if (p.cooldown > 0) p.cooldown -= dt;
    if (p.shield > 0) p.shield -= dt;
  }

  function stepBall(dt, harmless) {
    if (ball.owner >= 0) {
      const carrier = players[ball.owner];
      ball.x = carrier.x + carrier.fx * BALL.dribbleGap;
      ball.y = carrier.y + carrier.fy * BALL.dribbleGap;
      ball.vx = carrier.vx;
      ball.vy = carrier.vy;
      return 0;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const drag = Math.exp(-BALL.drag * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (Math.hypot(ball.vx, ball.vy) < 4) {
      ball.vx = 0;
      ball.vy = 0;
    }
    let events = 0;
    // Top and bottom boards always bounce.
    if (ball.y < PITCH.y + BALL.radius) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy);
      events |= EVENT_POST;
    } else if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy);
      events |= EVENT_POST;
    }
    const inMouth = Math.abs(ball.y - CENTRE.y) < GOAL.halfHeight - 2;
    // Left line: home's own goal — a ball crossing it is Komodo's goal.
    if (ball.x < PITCH.x + BALL.radius) {
      if (inMouth && !harmless) return goalScored(1);
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx);
      events |= EVENT_POST;
    } else if (ball.x > PITCH.x + PITCH.width - BALL.radius) {
      // Right line: Komodo's own goal — a ball crossing it is Garuda's goal.
      if (inMouth && !harmless) return goalScored(0);
      ball.x = PITCH.x + PITCH.width - BALL.radius;
      ball.vx = -Math.abs(ball.vx);
      events |= EVENT_POST;
    }
    // Goal posts: four small circles that bounce the ball.
    for (const px of [PITCH.x, PITCH.x + PITCH.width]) {
      for (const py of [CENTRE.y - GOAL.halfHeight, CENTRE.y + GOAL.halfHeight]) {
        const dx = ball.x - px;
        const dy = ball.y - py;
        const d = Math.hypot(dx, dy);
        const min = BALL.radius + GOAL.postRadius;
        if (d > 0 && d < min) {
          const nx = dx / d;
          const ny = dy / d;
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 2 * dot * nx;
            ball.vy -= 2 * dot * ny;
            ball.x = px + nx * min;
            ball.y = py + ny * min;
            events |= EVENT_POST;
          }
        }
      }
    }
    return events;
  }

  function goalScored(attackingTeam) {
    if (attackingTeam === 0) state.scoreHome += 1;
    else state.scoreAway += 1;
    state.goalTeam = attackingTeam;
    state.phase = 'goal';
    state.phaseTimer = 2.6;
    ball.vx = 0;
    ball.vy = 0;
    ball.owner = -1;
    return EVENT_GOAL;
  }

  function takeLooseBall() {
    if (ball.owner !== -1) return;
    let best = null;
    let bestD = Infinity;
    // Rotate who is checked first so neither team wins every tie.
    for (let k = 0; k < players.length; k += 1) {
      const p = players[(k + state.steps) % players.length];
      if (p.cooldown > 0) continue;
      const d = distance(p.x, p.y, ball.x, ball.y);
      if (d < PLAYER.trapRadius + BALL.radius && d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best !== null) {
      ball.owner = players.indexOf(best);
      best.shield = PLAYER.shieldTime;
      ball.lastTouch = best.team;
    }
  }

  function trySteal() {
    if (ball.owner === -1) return;
    const carrier = players[ball.owner];
    if (carrier.shield > 0) return;
    for (let k = 0; k < players.length; k += 1) {
      const p = players[(k + state.steps) % players.length];
      if (p.team === carrier.team || p.cooldown > 0) continue;
      if (distance(p.x, p.y, carrier.x, carrier.y) < PLAYER.trapRadius + 6) {
        if (random() < 0.85) {
          ball.owner = players.indexOf(p);
          p.shield = PLAYER.shieldTime;
          ball.lastTouch = p.team;
        } else {
          // A loose touch: the ball spills free.
          ball.owner = -1;
          const angle = Math.atan2(ball.y - p.y, ball.x - p.x);
          ball.vx = Math.cos(angle) * 160;
          ball.vy = Math.sin(angle) * 160;
        }
        p.cooldown = PLAYER.tackleCooldown;
        return;
      }
    }
  }

  /**
   * One fixed step. `command` is the human's input ({vector, sprint, shoot, pass, passX,
   * passY}) or null; with `autopilot` true the home team plays itself too (title backdrop
   * and screenshot scenes). With `harmless` true the clock is frozen and goals bounce off
   * the line instead of counting (the title backdrop).
   */
  function step(dt, command, autopilot, harmless) {
    if (state.phase === 'fulltime') return 0;
    state.elapsed += dt;
    state.steps += 1;

    if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      for (const p of players) {
        p.vx *= 0.9;
        p.vy *= 0.9;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      stepBall(dt, true);
      if (state.phaseTimer <= 0) kickoff(state.goalTeam === 0 ? 1 : 0);
      return 0;
    }
    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) state.phase = 'play';
      return 0;
    }

    if (!harmless) {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'fulltime';
        ball.owner = -1;
        return EVENT_FULLTIME;
      }
    }

    state.controlled = autopilot || command === null ? -1 : pickControlled();
    let events = 0;

    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      const isControlled = i === state.controlled;
      // A challenged carrier cannot sprint through the tackle: dribbling past a defender
      // who is right on top of you is slow, so the press has a real chance to win it.
      const challenged = ball.owner === i && nearestRival(p.x, p.y, p.team) < 48;
      if (isControlled && command !== null) {
        const speed = challenged ? 210 : command.sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
        const tx = p.x + command.vector.x * 10;
        const ty = p.y + command.vector.y * 10;
        movePlayer(p, tx, ty, command.vector.x === 0 && command.vector.y === 0 ? 0 : speed, dt);
        if (command.vector.x !== 0 || command.vector.y !== 0) {
          p.fx = command.vector.x;
          p.fy = command.vector.y;
          const len = Math.hypot(p.fx, p.fy);
          p.fx /= len;
          p.fy /= len;
        }
        if (ball.owner === i) {
          if (command.shoot) {
            const attackX = goalX(p.team);
            shootAt(p, attackX, CENTRE.y + (random() - 0.5) * GOAL.halfHeight, BALL.shotSpeed);
            events |= EVENT_KICK;
          } else if (command.pass) {
            const dx = command.passX !== undefined ? command.passX - p.x : goalX(p.team) - p.x;
            const dy = command.passY !== undefined ? command.passY - p.y : CENTRE.y - p.y;
            const len = Math.hypot(dx, dy) || 1;
            const mate = bestMate(p, dx / len, dy / len);
            if (mate !== null) {
              passTo(p, mate);
              events |= EVENT_KICK;
            }
          }
        }
      } else {
        const target = aiTarget(p);
        const speed = challenged ? Math.min(target.speed, 210) : target.speed;
        movePlayer(p, target.x, target.y, speed, dt);
        if (ball.owner === i) events |= aiWithBall(p);
      }
    }

    takeLooseBall();
    trySteal();
    events |= stepBall(dt, harmless);
    return events;
  }

  reset();
  return { state, reset, step, kickoff };
}
