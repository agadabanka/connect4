/**
 * Connect Four — TypeScript IL game spec using @engine SDK.
 *
 * 7-column, 6-row drop game. Two AI players compete:
 *   - Red: Minimax-based (looks ahead 4 moves)
 *   - Yellow: Heuristic evaluator (center preference + blocking)
 */

import { defineGame } from '@engine/core';
import { pickBestMove } from '@engine/ai';
import {
  clearCanvas, drawBorder, drawCircle, drawRoundedRect,
  drawTextCell, drawHUD, drawGameOver, drawLabel,
} from '@engine/render';
import { drawTouchOverlay } from '@engine/touch';

// ── Constants ───────────────────────────────────────────────────────

const COLS = 7;
const ROWS = 6;
const CELL = 70;
const MARGIN = 20;
const BOARD_W = COLS * CELL;
const BOARD_H = ROWS * CELL;

// ── Game Definition ─────────────────────────────────────────────────

const game = defineGame({
  display: {
    type: 'custom',
    width: COLS,
    height: ROWS,
    cellSize: CELL,
    canvasWidth: BOARD_W + MARGIN * 2 + 160,
    canvasHeight: BOARD_H + MARGIN * 2 + 40,
    offsetX: MARGIN,
    offsetY: MARGIN + 30,
    background: '#0a1628',
  },
  input: {
    restart: { keys: ['r', 'R'] },
  },
});

// ── Resources ───────────────────────────────────────────────────────

game.resource('state', {
  score: 0,
  gameOver: false,
  winner: null, // 'red' | 'yellow' | 'draw'
  currentTurn: 'red',
  moveCount: 0,
  message: "Red's turn",
});

game.resource('board', {
  grid: Array.from({ length: ROWS }, () => new Array(COLS).fill(null)),
  lastMove: null,
});

game.resource('_aiTimer', { elapsed: 0 });

// ── AI Turn System ──────────────────────────────────────────────────

const AI_DELAY = 500;

game.system('ai', function aiSystem(world, dt) {
  const state = world.getResource('state');
  if (state.gameOver) return;

  const timer = world.getResource('_aiTimer');
  timer.elapsed += dt;
  if (timer.elapsed < AI_DELAY) return;
  timer.elapsed = 0;

  const board = world.getResource('board');
  const grid = board.grid;
  const color = state.currentTurn;

  // Get valid columns (not full)
  const validCols = [];
  for (let c = 0; c < COLS; c++) {
    if (grid[0][c] === null) validCols.push(c);
  }
  if (validCols.length === 0) {
    state.gameOver = true;
    state.winner = 'draw';
    state.message = "It's a draw!";
    return;
  }

  let col;
  if (color === 'red') {
    col = minimaxPick(grid, 'red', 4);
  } else {
    col = heuristicPick(grid, 'yellow');
  }

  // Drop piece
  const row = dropPiece(grid, col, color);
  if (row === -1) return;

  board.lastMove = { col, row };
  state.moveCount++;

  // Check win
  if (checkWin(grid, row, col, color)) {
    state.gameOver = true;
    state.winner = color;
    state.message = `${color === 'red' ? 'Red' : 'Yellow'} wins!`;
    state.score += color === 'red' ? 100 : 50;
    return;
  }

  // Check draw
  if (grid[0].every(c => c !== null)) {
    state.gameOver = true;
    state.winner = 'draw';
    state.message = "It's a draw!";
    return;
  }

  state.currentTurn = color === 'red' ? 'yellow' : 'red';
  state.message = `${state.currentTurn === 'red' ? 'Red' : 'Yellow'}'s turn`;
});

// ── Game Logic ───────────────────────────────────────────────────────

function dropPiece(grid, col, color) {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (grid[r][col] === null) {
      grid[r][col] = color;
      return r;
    }
  }
  return -1;
}

function undropPiece(grid, col) {
  for (let r = 0; r < ROWS; r++) {
    if (grid[r][col] !== null) {
      grid[r][col] = null;
      return;
    }
  }
}

function checkWin(grid, row, col, color) {
  const dirs = [[0,1],[1,0],[1,1],[1,-1]];
  for (const [dr, dc] of dirs) {
    let count = 1;
    for (let d = 1; d <= 3; d++) {
      const r = row + dr * d, c = col + dc * d;
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS || grid[r][c] !== color) break;
      count++;
    }
    for (let d = 1; d <= 3; d++) {
      const r = row - dr * d, c = col - dc * d;
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS || grid[r][c] !== color) break;
      count++;
    }
    if (count >= 4) return true;
  }
  return false;
}

function getValidCols(grid) {
  const cols = [];
  for (let c = 0; c < COLS; c++) {
    if (grid[0][c] === null) cols.push(c);
  }
  return cols;
}

// Minimax AI for Red
function minimaxPick(grid, color, depth) {
  const valid = getValidCols(grid);
  let bestCol = valid[0];
  let bestScore = -Infinity;

  for (const col of valid) {
    const row = dropPiece(grid, col, color);
    const score = minimax(grid, depth - 1, false, color, -Infinity, Infinity);
    undropPiece(grid, col);
    if (score > bestScore) {
      bestScore = score;
      bestCol = col;
    }
  }
  return bestCol;
}

function minimax(grid, depth, isMax, aiColor, alpha, beta) {
  const opp = aiColor === 'red' ? 'yellow' : 'red';
  const valid = getValidCols(grid);
  if (valid.length === 0) return 0;

  // Check terminal states
  for (const col of valid) {
    // Quick check: would the last move have won?
  }

  if (depth === 0) return evaluateBoard(grid, aiColor);

  if (isMax) {
    let maxEval = -Infinity;
    for (const col of valid) {
      const row = dropPiece(grid, col, aiColor);
      if (checkWin(grid, row, col, aiColor)) { undropPiece(grid, col); return 10000; }
      const ev = minimax(grid, depth - 1, false, aiColor, alpha, beta);
      undropPiece(grid, col);
      maxEval = Math.max(maxEval, ev);
      alpha = Math.max(alpha, ev);
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const col of valid) {
      const row = dropPiece(grid, col, opp);
      if (checkWin(grid, row, col, opp)) { undropPiece(grid, col); return -10000; }
      const ev = minimax(grid, depth - 1, true, aiColor, alpha, beta);
      undropPiece(grid, col);
      minEval = Math.min(minEval, ev);
      beta = Math.min(beta, ev);
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

function evaluateBoard(grid, color) {
  let score = 0;
  // Center column preference
  for (let r = 0; r < ROWS; r++) {
    if (grid[r][3] === color) score += 3;
  }
  // Count 2s and 3s in a row
  const dirs = [[0,1],[1,0],[1,1],[1,-1]];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      for (const [dr, dc] of dirs) {
        let mine = 0, empty = 0, opp = 0;
        for (let d = 0; d < 4; d++) {
          const rr = r + dr * d, cc = c + dc * d;
          if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) { opp = 4; break; }
          if (grid[rr][cc] === color) mine++;
          else if (grid[rr][cc] === null) empty++;
          else opp++;
        }
        if (opp === 0) {
          if (mine === 3) score += 50;
          else if (mine === 2) score += 5;
        }
        if (mine === 0 && opp >= 3) score -= 40;
      }
    }
  }
  return score;
}

// Heuristic AI for Yellow
function heuristicPick(grid, color) {
  const opp = color === 'red' ? 'yellow' : 'red';
  const valid = getValidCols(grid);

  // Check for winning move
  for (const col of valid) {
    const row = dropPiece(grid, col, color);
    if (checkWin(grid, row, col, color)) { undropPiece(grid, col); return col; }
    undropPiece(grid, col);
  }
  // Block opponent's winning move
  for (const col of valid) {
    const row = dropPiece(grid, col, opp);
    if (checkWin(grid, row, col, opp)) { undropPiece(grid, col); return col; }
    undropPiece(grid, col);
  }
  // Prefer center
  const moves = valid.map(c => ({ col: c, score: 4 - Math.abs(c - 3) + Math.random() * 2 }));
  return pickBestMove(moves, m => m.score).col;
}

// ── Render System ───────────────────────────────────────────────────

game.system('render', function renderSystem(world, _dt) {
  const renderer = world.getResource('renderer');
  if (!renderer) return;

  const { ctx } = renderer;
  const state = world.getResource('state');
  const board = world.getResource('board');
  const ox = MARGIN;
  const oy = MARGIN + 30;

  clearCanvas(ctx, '#0a1628');

  // Title
  drawLabel(ctx, 'CONNECT FOUR', ox, oy - 10, { color: '#fff', fontSize: 18 });

  // Board background (blue)
  drawRoundedRect(ctx, ox, oy, BOARD_W, BOARD_H, 10, '#1a3a6a', { strokeColor: '#2a5a9a', strokeWidth: 2 });

  // Draw cells
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cx = ox + c * CELL + CELL / 2;
      const cy = oy + r * CELL + CELL / 2;
      const piece = board.grid[r][c];
      const radius = CELL * 0.38;

      if (piece === 'red') {
        drawCircle(ctx, cx, cy, radius, '#E53935', { strokeColor: '#B71C1C', strokeWidth: 2 });
      } else if (piece === 'yellow') {
        drawCircle(ctx, cx, cy, radius, '#FDD835', { strokeColor: '#F9A825', strokeWidth: 2 });
      } else {
        drawCircle(ctx, cx, cy, radius, '#0a1628', { strokeColor: '#0d2040', strokeWidth: 1 });
      }

      // Highlight last move
      if (board.lastMove && board.lastMove.row === r && board.lastMove.col === c) {
        drawCircle(ctx, cx, cy, radius + 3, 'transparent', { strokeColor: '#fff', strokeWidth: 2 });
      }
    }
  }

  // HUD
  const hudX = ox + BOARD_W + 15;
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = state.currentTurn === 'red' ? '#E53935' : '#FDD835';
  ctx.fillText(state.message, hudX, oy + 30);

  ctx.font = '12px monospace';
  ctx.fillStyle = '#888';
  ctx.fillText(`Moves: ${state.moveCount}`, hudX, oy + 60);

  // Player indicators
  drawCircle(ctx, hudX + 8, oy + 90, 8, '#E53935');
  ctx.fillStyle = '#ccc';
  ctx.fillText('Red (Minimax)', hudX + 22, oy + 95);

  drawCircle(ctx, hudX + 8, oy + 115, 8, '#FDD835');
  ctx.fillStyle = '#ccc';
  ctx.fillText('Yellow (Heuristic)', hudX + 22, oy + 120);

  if (state.gameOver) {
    drawGameOver(ctx, ox, oy, BOARD_W, BOARD_H, {
      title: state.winner === 'draw' ? 'DRAW!' : `${state.winner === 'red' ? 'RED' : 'YELLOW'} WINS!`,
      titleColor: state.winner === 'red' ? '#E53935' : state.winner === 'yellow' ? '#FDD835' : '#fff',
      subtitle: 'Press R to restart',
    });
  }

  drawTouchOverlay(ctx, ctx.canvas.width, ctx.canvas.height);
});

export default game;
