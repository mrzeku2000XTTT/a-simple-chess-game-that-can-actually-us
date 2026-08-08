import React from 'react';
import Square from './Square.jsx';
import { PIECE_UNICODE, squareName } from '../engine/chess.js';

// Renders the 8x8 board. White at bottom (board[7] = rank 1).
export default function Board({
  board,
  selected,
  legalDests,
  onSquareClick,
  lastMove,
  inCheckSquare,
}) {
  const isDest = (r, c) =>
    legalDests && legalDests.some((d) => d.r === r && d.c === c);

  const isSel = (r, c) => selected && selected.r === r && selected.c === c;

  const isLast = (r, c) =>
    lastMove &&
    ((lastMove.from.r === r && lastMove.from.c === c) ||
      (lastMove.to.r === r && lastMove.to.c === c));

  const isCheck = (r, c) =>
    inCheckSquare && inCheckSquare.r === r && inCheckSquare.c === c;

  return (
    <div className="cx-board" role="grid" aria-label="Chess board">
      {board.map((row, r) =>
        row.map((piece, c) => {
          const glyph = piece ? PIECE_UNICODE[piece.color + piece.type] : null;
          return (
            <Square
              key={r + '-' + c}
              glyph={glyph}
              dark={(r + c) % 2 === 1}
              selected={isSel(r, c)}
              isLegal={isDest(r, c)}
              isLast={isLast(r, c)}
              isCheck={isCheck(r, c)}
              label={squareName({ r, c }) + (piece ? ' ' + piece.color + piece.type : ' empty')}
              onClick={() => onSquareClick({ r, c })}
            />
          );
        })
      )}
    </div>
  );
}
