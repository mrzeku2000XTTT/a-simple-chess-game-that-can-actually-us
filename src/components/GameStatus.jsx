import React from 'react';

const TURN_LABEL = { w: 'White', b: 'Black' };

// Shows whose turn it is plus a banner for check / checkmate / stalemate.
export default function GameStatus({ status, turn }) {
  let banner = null;
  if (status === 'checkmate') {
    const winner = turn === 'w' ? 'Black' : 'White';
    banner = (
      <div className="cx-banner cx-banner-end">
        Checkmate - {winner} wins
      </div>
    );
  } else if (status === 'stalemate') {
    banner = <div className="cx-banner cx-banner-draw">Stalemate - draw</div>;
  } else if (status === 'check') {
    banner = (
      <div className="cx-banner cx-banner-check">
        {TURN_LABEL[turn]} is in check
      </div>
    );
  }

  const gameOver = status === 'checkmate' || status === 'stalemate';

  return (
    <div className="cx-status">
      <div className="cx-turn">
        <span
          className={'cx-turn-dot ' + (turn === 'w' ? 'cx-turn-white' : 'cx-turn-black')}
        />
        {gameOver ? (
          <span>Game over</span>
        ) : (
          <span>{TURN_LABEL[turn]} to move</span>
        )}
      </div>
      {banner}
    </div>
  );
}
