// All drawing: the pitch, the goals, the players and ball, the scoreboard and clock, and
// the title, goal, paused and full-time screens. Nothing here touches the rules; it only
// paints the state the world hands it.
import { BALL, FIELD, GOAL, PALETTE, PITCH, PLAYER, FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function drawPitch() {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mown stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(CENTRE.x, PITCH.y);
    ctx.lineTo(CENTRE.x, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, goal areas and spots, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), CENTRE.y - 130, 150, 260);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), CENTRE.y - 84, 62, 168);
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, CENTRE.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + dir * 150, CENTRE.y, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
      // Corner arcs: quarter arcs hugging each corner, inside the pitch.
      for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
        const top = cy === PITCH.y;
        const start = side === 0 ? (top ? 0 : -Math.PI / 2) : (top ? Math.PI / 2 : Math.PI);
        const end = start + Math.PI / 2;
        ctx.beginPath();
        ctx.arc(x0, cy, 18, start, end);
        ctx.stroke();
      }
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(x0, CENTRE.y - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x0 + (i * GOAL.depth) / 4, CENTRE.y - GOAL.halfHeight);
        ctx.lineTo(x0 + (i * GOAL.depth) / 4, CENTRE.y + GOAL.halfHeight);
        ctx.stroke();
      }
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x0, CENTRE.y - GOAL.halfHeight + (i * GOAL.halfHeight * 2) / 4);
        ctx.lineTo(x0 + GOAL.depth, CENTRE.y - GOAL.halfHeight + (i * GOAL.halfHeight * 2) / 4);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      for (const py of [CENTRE.y - GOAL.halfHeight, CENTRE.y + GOAL.halfHeight]) {
        ctx.beginPath();
        ctx.arc(side === 0 ? PITCH.x : PITCH.x + PITCH.width, py, GOAL.postRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawPlayer(p, controlled) {
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 5, PLAYER.radius, PLAYER.radius * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    if (controlled) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER.radius - 16);
      ctx.lineTo(p.x - 7, p.y - PLAYER.radius - 26);
      ctx.lineTo(p.x + 7, p.y - PLAYER.radius - 26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = p.trim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius - 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
  }

  function drawBall(ball) {
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x + 3, ball.y + 5, BALL.radius, BALL.radius * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c2733';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1c2733';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - 4.5, ball.y - 3, 1.4, 0, Math.PI * 2);
    ctx.arc(ball.x + 4.5, ball.y - 3, 1.4, 0, Math.PI * 2);
    ctx.arc(ball.x, ball.y + 5, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHud(state, info) {
    ctx.fillStyle = PALETTE.hud;
    ctx.fillRect(0, 0, FIELD.width, 72);
    ctx.fillStyle = PALETTE.hudEdge;
    ctx.fillRect(0, 72, FIELD.width, 2);
    ctx.textBaseline = 'middle';
    // Home side, left.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e5383b';
    roundRect(28, 16, 150, 40, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('GARUDA', 44, 37);
    // Away side, right.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#2563eb';
    roundRect(FIELD.width - 178, 16, 150, 40, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText('KOMODO', FIELD.width - 44, 37);
    // Score and clock, centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`${state.scoreHome}  :  ${state.scoreAway}`, FIELD.width / 2, 30);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(formatClock(state.clock), FIELD.width / 2, 58);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('GARUDA CUP · 2:00', 28, 66);
    ctx.textAlign = 'right';
    ctx.fillText(info.muted ? 'M — sound off' : 'M — mute', FIELD.width - 28, 66);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function dim(alpha) {
    ctx.fillStyle = `rgba(8, 14, 11, ${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitle(state, info) {
    dim(0.62);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 96px ${FONT}`;
    ctx.fillText('GARUDA CUP', FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('Five-a-side soccer · Garuda vs Komodo', FIELD.width / 2, 310);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `21px ${FONT}`;
    ctx.fillText('Move  WASD / Arrows      Shoot  Space      Pass  X or Click      Sprint  Shift', FIELD.width / 2, 380);
    ctx.fillText('P  Pause      M  Mute      R  Restart', FIELD.width / 2, 414);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillText('Press ENTER to kick off', FIELD.width / 2, 486);
    if (info.best !== null && info.best !== undefined) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `18px ${FONT}`;
      ctx.fillText(info.best, FIELD.width / 2, 540);
    }
  }

  function drawGoalBanner(state) {
    const name = state.goalTeam === 0 ? 'GARUDA' : 'KOMODO';
    const color = state.goalTeam === 0 ? '#e5383b' : '#2563eb';
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    roundRect(FIELD.width / 2 - 260, 250, 520, 110, 16);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('GOAL!', FIELD.width / 2, 296);
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(`${name}  ${state.scoreHome} – ${state.scoreAway}`, FIELD.width / 2, 336);
  }

  function drawPaused() {
    dim(0.6);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 56px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 350);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `22px ${FONT}`;
    ctx.fillText('Press P to resume', FIELD.width / 2, 400);
  }

  function drawFullTime(state, info) {
    dim(0.66);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('FULL TIME', FIELD.width / 2, 260);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillText(`Garuda ${state.scoreHome} – ${state.scoreAway} Komodo`, FIELD.width / 2, 340);
    const result = state.scoreHome > state.scoreAway ? 'Garuda win the cup!' : state.scoreHome < state.scoreAway ? 'Komodo take it this time.' : 'Dead level — a draw.';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `24px ${FONT}`;
    ctx.fillText(result, FIELD.width / 2, 396);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('Press R to play again', FIELD.width / 2, 462);
    if (info.best !== null && info.best !== undefined) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `18px ${FONT}`;
      ctx.fillText(info.best, FIELD.width / 2, 510);
    }
  }

  function draw(state, screen, info) {
    drawPitch();
    drawGoals();
    for (let i = 0; i < state.players.length; i += 1) drawPlayer(state.players[i], i === state.controlled && screen === SCREEN_PLAY);
    drawBall(state.ball);
    drawHud(state, info);
    if (screen === SCREEN_TITLE) drawTitle(state, info);
    else if (screen === SCREEN_GOAL) drawGoalBanner(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_FULLTIME) drawFullTime(state, info);
  }

  return { draw };
}
