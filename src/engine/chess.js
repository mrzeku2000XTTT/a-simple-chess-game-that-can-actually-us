// Pure chess rules engine - no React, no imports, no side effects.
// Board layout: board[0] = rank 8 (black back rank), board[7] = rank 1 (white).
// board[r][c], r = 0..7 top->bottom, c = 0..7 left(file a)->right(file h).
// Piece = { type: 'p'|'n'|'b'|'r'|'q'|'k', color: 'w'|'b' } or null.

export const PIECE_UNICODE = {
  wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙',
  bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟',
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function p(type, color) {
  return { type, color };
}

export function initialBoard() {
  const empty = () => [null, null, null, null, null, null, null, null];
  const board = [empty(), empty(), empty(), empty(), empty(), empty(), empty(), empty()];
  const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let c = 0; c < 8; c++) {
    board[0][c] = p(back[c], 'b'); // rank 8
    board[1][c] = p('p', 'b');     // rank 7
    board[6][c] = p('p', 'w');     // rank 2
    board[7][c] = p(back[c], 'w'); // rank 1
  }
  return board;
}

export function cloneBoard(board) {
  const out = new Array(8);
  for (let r = 0; r < 8; r++) {
    const row = new Array(8);
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      row[c] = sq ? { type: sq.type, color: sq.color } : null;
    }
    out[r] = row;
  }
  return out;
}

export function initialState() {
  return {
    turn: 'w',
    castling: { wk: true, wq: true, bk: true, bq: true },
    enPassant: null,
  };
}

export function squareName({ r, c }) {
  return FILES[c] + (8 - r);
}

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function opposite(color) {
  return color === 'w' ? 'b' : 'w';
}

function findKing(board, color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (sq && sq.type === 'k' && sq.color === color) return { r, c };
    }
  }
  return null;
}

// Core helper: is `square` attacked by any piece of color `byColor`?
export function isSquareAttacked(board, square, byColor) {
  const { r, c } = square;

  // Pawn attacks: a byColor pawn attacks diagonally forward.
  // White pawns move up the board (decreasing r), black move down (increasing r).
  const pawnDir = byColor === 'w' ? 1 : -1; // where an attacking pawn would sit relative to target
  for (const dc of [-1, 1]) {
    const pr = r + pawnDir;
    const pc = c + dc;
    if (inBounds(pr, pc)) {
      const sq = board[pr][pc];
      if (sq && sq.color === byColor && sq.type === 'p') return true;
    }
  }

  // Knight attacks
  const knightDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightDeltas) {
    const nr = r + dr;
    const nc = c + dc;
    if (inBounds(nr, nc)) {
      const sq = board[nr][nc];
      if (sq && sq.color === byColor && sq.type === 'n') return true;
    }
  }

  // King attacks (adjacent)
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = r + dr;
      const kc = c + dc;
      if (inBounds(kr, kc)) {
        const sq = board[kr][kc];
        if (sq && sq.color === byColor && sq.type === 'k') return true;
      }
    }
  }

  // Sliding: rook/queen (orthogonal)
  const orthogonal = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of orthogonal) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const sq = board[nr][nc];
      if (sq) {
        if (sq.color === byColor && (sq.type === 'r' || sq.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Sliding: bishop/queen (diagonal)
  const diagonal = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diagonal) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const sq = board[nr][nc];
      if (sq) {
        if (sq.color === byColor && (sq.type === 'b' || sq.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isInCheck(board, color) {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king, opposite(color));
}

function addSlidingMoves(board, from, color, directions, out) {
  for (const [dr, dc] of directions) {
    let nr = from.r + dr;
    let nc = from.c + dc;
    while (inBounds(nr, nc)) {
      const sq = board[nr][nc];
      if (!sq) {
        out.push({ r: nr, c: nc });
      } else {
        if (sq.color !== color) out.push({ r: nr, c: nc });
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
}

function pawnMoves(board, from, color, state, out) {
  const dir = color === 'w' ? -1 : 1; // white moves up (decreasing r)
  const startRank = color === 'w' ? 6 : 1;
  const oneR = from.r + dir;

  // Single push
  if (inBounds(oneR, from.c) && !board[oneR][from.c]) {
    out.push({ r: oneR, c: from.c });
    // Double push
    const twoR = from.r + 2 * dir;
    if (from.r === startRank && inBounds(twoR, from.c) && !board[twoR][from.c]) {
      out.push({ r: twoR, c: from.c });
    }
  }

  // Captures + en passant
  for (const dc of [-1, 1]) {
    const cr = oneR;
    const cc = from.c + dc;
    if (!inBounds(cr, cc)) continue;
    const target = board[cr][cc];
    if (target && target.color !== color) {
      out.push({ r: cr, c: cc });
    } else if (
      !target &&
      state.enPassant &&
      state.enPassant.r === cr &&
      state.enPassant.c === cc
    ) {
      out.push({ r: cr, c: cc });
    }
  }
}

function knightMoves(board, from, color, out) {
  const deltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of deltas) {
    const nr = from.r + dr;
    const nc = from.c + dc;
    if (!inBounds(nr, nc)) continue;
    const sq = board[nr][nc];
    if (!sq || sq.color !== color) out.push({ r: nr, c: nc });
  }
}

function kingMoves(board, from, color, state, out) {
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = from.r + dr;
      const nc = from.c + dc;
      if (!inBounds(nr, nc)) continue;
      const sq = board[nr][nc];
      if (!sq || sq.color !== color) out.push({ r: nr, c: nc });
    }
  }

  // Castling
  const enemy = opposite(color);
  const homeRank = color === 'w' ? 7 : 0;
  if (from.r !== homeRank || from.c !== 4) return;
  if (isSquareAttacked(board, { r: homeRank, c: 4 }, enemy)) return; // cannot castle out of check

  const kingSide = color === 'w' ? state.castling.wk : state.castling.bk;
  const queenSide = color === 'w' ? state.castling.wq : state.castling.bq;

  // King side: squares f,g empty; e,f,g not attacked; rook on h.
  if (kingSide) {
    const rook = board[homeRank][7];
    if (
      rook && rook.type === 'r' && rook.color === color &&
      !board[homeRank][5] && !board[homeRank][6] &&
      !isSquareAttacked(board, { r: homeRank, c: 5 }, enemy) &&
      !isSquareAttacked(board, { r: homeRank, c: 6 }, enemy)
    ) {
      out.push({ r: homeRank, c: 6, castle: 'k' });
    }
  }

  // Queen side: squares b,c,d empty; e,d,c not attacked; rook on a.
  if (queenSide) {
    const rook = board[homeRank][0];
    if (
      rook && rook.type === 'r' && rook.color === color &&
      !board[homeRank][1] && !board[homeRank][2] && !board[homeRank][3] &&
      !isSquareAttacked(board, { r: homeRank, c: 3 }, enemy) &&
      !isSquareAttacked(board, { r: homeRank, c: 2 }, enemy)
    ) {
      out.push({ r: homeRank, c: 2, castle: 'q' });
    }
  }
}

function pseudoLegalMoves(board, from, state) {
  const piece = board[from.r] && board[from.r][from.c];
  if (!piece) return [];
  const color = piece.color;
  const out = [];

  switch (piece.type) {
    case 'p':
      pawnMoves(board, from, color, state, out);
      break;
    case 'n':
      knightMoves(board, from, color, out);
      break;
    case 'b':
      addSlidingMoves(board, from, color, [[-1, -1], [-1, 1], [1, -1], [1, 1]], out);
      break;
    case 'r':
      addSlidingMoves(board, from, color, [[-1, 0], [1, 0], [0, -1], [0, 1]], out);
      break;
    case 'q':
      addSlidingMoves(
        board, from, color,
        [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]],
        out
      );
      break;
    case 'k':
      kingMoves(board, from, color, state, out);
      break;
    default:
      break;
  }
  return out;
}

// Apply a move on a cloned board WITHOUT computing SAN or full state (used for check testing).
function simulate(board, from, to, state) {
  const nb = cloneBoard(board);
  const piece = nb[from.r][from.c];
  if (!piece) return nb;

  // En passant capture removal
  if (
    piece.type === 'p' &&
    to.c !== from.c &&
    !nb[to.r][to.c] &&
    state.enPassant &&
    state.enPassant.r === to.r &&
    state.enPassant.c === to.c
  ) {
    const capturedRow = from.r; // the pawn to remove sits on the mover's originating rank
    nb[capturedRow][to.c] = null;
  }

  // Castling rook movement
  if (piece.type === 'k' && Math.abs(to.c - from.c) === 2) {
    const rank = from.r;
    if (to.c === 6) {
      nb[rank][5] = nb[rank][7];
      nb[rank][7] = null;
    } else if (to.c === 2) {
      nb[rank][3] = nb[rank][0];
      nb[rank][0] = null;
    }
  }

  nb[to.r][to.c] = piece;
  nb[from.r][from.c] = null;

  // Promotion to queen
  if (piece.type === 'p' && (to.r === 0 || to.r === 7)) {
    nb[to.r][to.c] = { type: 'q', color: piece.color };
  }

  return nb;
}

export function legalMoves(board, from, state) {
  const piece = board[from.r] && board[from.r][from.c];
  if (!piece || piece.color !== state.turn) return [];

  const pseudo = pseudoLegalMoves(board, from, state);
  const legal = [];
  for (const move of pseudo) {
    const nb = simulate(board, from, move, state);
    if (!isInCheck(nb, piece.color)) {
      legal.push({ r: move.r, c: move.c });
    }
  }
  return legal;
}

function hasAnyLegalMove(board, color, state) {
  const effectiveState = state.turn === color ? state : { ...state, turn: color };
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (sq && sq.color === color) {
        if (legalMoves(board, { r, c }, effectiveState).length > 0) return true;
      }
    }
  }
  return false;
}

export function isCheckmate(board, color, state) {
  return isInCheck(board, color) && !hasAnyLegalMove(board, color, state);
}

export function isStalemate(board, color, state) {
  return !isInCheck(board, color) && !hasAnyLegalMove(board, color, state);
}

function pieceLetter(type) {
  switch (type) {
    case 'k': return 'K';
    case 'q': return 'Q';
    case 'r': return 'R';
    case 'b': return 'B';
    case 'n': return 'N';
    default: return '';
  }
}

export function makeMove(board, from, to, state) {
  const piece = board[from.r] && board[from.r][from.c];
  if (!piece) {
    // No-op guard: return unchanged copies.
    return {
      board: cloneBoard(board),
      state: { ...state, enPassant: state.enPassant, castling: { ...state.castling } },
      capture: false,
      san: '',
      promotion: false,
    };
  }

  const nb = cloneBoard(board);
  const color = piece.color;
  const enemy = opposite(color);
  const targetBefore = board[to.r][to.c];

  let capture = !!targetBefore;
  let promotion = false;
  let castle = null;

  // Detect castling by king two-square move.
  if (piece.type === 'k' && Math.abs(to.c - from.c) === 2) {
    castle = to.c === 6 ? 'k' : 'q';
  }

  // En passant capture
  let enPassantCapture = false;
  if (
    piece.type === 'p' &&
    to.c !== from.c &&
    !targetBefore &&
    state.enPassant &&
    state.enPassant.r === to.r &&
    state.enPassant.c === to.c
  ) {
    enPassantCapture = true;
    capture = true;
    nb[from.r][to.c] = null; // remove the passed pawn on mover's rank
  }

  // Move rook for castling
  if (castle) {
    const rank = from.r;
    if (castle === 'k') {
      nb[rank][5] = nb[rank][7];
      nb[rank][7] = null;
    } else {
      nb[rank][3] = nb[rank][0];
      nb[rank][0] = null;
    }
  }

  // Move the piece
  nb[to.r][to.c] = { type: piece.type, color };
  nb[from.r][from.c] = null;

  // Promotion to queen
  if (piece.type === 'p' && (to.r === 0 || to.r === 7)) {
    nb[to.r][to.c] = { type: 'q', color };
    promotion = true;
  }

  // Update castling rights
  const castling = { ...state.castling };
  if (piece.type === 'k') {
    if (color === 'w') { castling.wk = false; castling.wq = false; }
    else { castling.bk = false; castling.bq = false; }
  }
  if (piece.type === 'r') {
    if (color === 'w') {
      if (from.r === 7 && from.c === 0) castling.wq = false;
      if (from.r === 7 && from.c === 7) castling.wk = false;
    } else {
      if (from.r === 0 && from.c === 0) castling.bq = false;
      if (from.r === 0 && from.c === 7) castling.bk = false;
    }
  }
  // Rook captured -> revoke that side's rights
  if (targetBefore && targetBefore.type === 'r') {
    if (to.r === 7 && to.c === 0) castling.wq = false;
    if (to.r === 7 && to.c === 7) castling.wk = false;
    if (to.r === 0 && to.c === 0) castling.bq = false;
    if (to.r === 0 && to.c === 7) castling.bk = false;
  }

  // En passant target for the next move (only on double pawn push)
  let enPassant = null;
  if (piece.type === 'p' && Math.abs(to.r - from.r) === 2) {
    enPassant = { r: (from.r + to.r) / 2, c: from.c };
  }

  const newState = {
    turn: enemy,
    castling,
    enPassant,
  };

  // Build SAN
  let san;
  if (castle === 'k') {
    san = 'O-O';
  } else if (castle === 'q') {
    san = 'O-O-O';
  } else {
    const dest = squareName(to);
    if (piece.type === 'p') {
      const capStr = capture ? FILES[from.c] + 'x' : '';
      san = capStr + dest + (promotion ? '=Q' : '');
    } else {
      san = pieceLetter(piece.type) + (capture ? 'x' : '') + dest;
    }
  }

  // Check / checkmate suffix (relative to the side now to move = enemy)
  if (isCheckmate(nb, enemy, newState)) {
    san += '#';
  } else if (isInCheck(nb, enemy)) {
    san += '+';
  }

  return {
    board: nb,
    state: newState,
    capture,
    san,
    promotion,
  };
}
