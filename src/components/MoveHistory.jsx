import React from 'react';

// Lists moves in numbered pairs; each SAN links to its Kaspa explorer tx.
export default function MoveHistory({ moves }) {
  const pairs = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({
      num: i / 2 + 1,
      white: moves[i],
      black: moves[i + 1] || null,
    });
  }

  return (
    <div className="cx-history">
      <h2 className="cx-history-title">Move history</h2>
      {moves.length === 0 ? (
        <p className="cx-history-empty">
          No moves yet. Every move is broadcast to Kaspa L1.
        </p>
      ) : (
        <ol className="cx-history-list">
          {pairs.map((row) => (
            <li key={row.num} className="cx-history-row">
              <span className="cx-history-num">{row.num}.</span>
              <MoveCell move={row.white} />
              <MoveCell move={row.black} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function MoveCell({ move }) {
  if (!move) return <span className="cx-history-cell cx-history-blank" />;
  if (move.explorerUrl && move.txId) {
    return (
      <a
        className="cx-history-cell cx-history-link"
        href={move.explorerUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={'tx ' + move.txId}
      >
        {move.san}
      </a>
    );
  }
  return <span className="cx-history-cell">{move.san}</span>;
}
