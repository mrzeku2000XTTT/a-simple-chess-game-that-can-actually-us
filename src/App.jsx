import React, { useMemo, useState } from 'react';
import WalletWidget from './components/WalletWidget.jsx';
import Board from './components/Board.jsx';
import MoveHistory from './components/MoveHistory.jsx';
import GameStatus from './components/GameStatus.jsx';
import useWallet from './hooks/useWallet.js';
import {
  initialBoard,
  initialState,
  legalMoves,
  makeMove,
  isInCheck,
  isCheckmate,
  isStalemate,
} from './engine/chess.js';

// Each move is committed on Kaspa L1 via a tiny self-send that pays the real fee.
const MOVE_FEE = 0.2;

function findKingSquare(board, color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (sq && sq.type === 'k' && sq.color === color) return { r, c };
    }
  }
  return null;
}

export default function App() {
  const wallet = useWallet();
  const [board, setBoard] = useState(() => initialBoard());
  const [gameState, setGameState] = useState(() => initialState());
  const [selected, setSelected] = useState(null);
  const [legalDests, setLegalDests] = useState([]);
  const [moves, setMoves] = useState([]);
  const [status, setStatus] = useState('playing');
  const [lastMove, setLastMove] = useState(null);
  const [broadcasting, setBroadcasting] = useState(false);
  const [moveError, setMoveError] = useState(null);

  const gameOver = status === 'checkmate' || status === 'stalemate';

  const inCheckSquare = useMemo(() => {
    if (isInCheck(board, gameState.turn)) {
      return findKingSquare(board, gameState.turn);
    }
    return null;
  }, [board, gameState.turn]);

  const clearSelection = () => {
    setSelected(null);
    setLegalDests([]);
  };

  const recomputeStatus = (nextBoard, nextState) => {
    const t = nextState.turn;
    if (isCheckmate(nextBoard, t, nextState)) return 'checkmate';
    if (isStalemate(nextBoard, t, nextState)) return 'stalemate';
    if (isInCheck(nextBoard, t)) return 'check';
    return 'playing';
  };

  const commitMove = async (from, to) => {
    setMoveError(null);

    if (!wallet.state.connected) {
      setMoveError('Connect your TTT Kaspa wallet to move.');
      return;
    }

    setBroadcasting(true);
    try {
      // Self-send pays the real L1 fee and records the move on chain.
      const txId = await wallet.send(wallet.state.address, MOVE_FEE);

      const result = makeMove(board, from, to, gameState);
      const nextStatus = recomputeStatus(result.board, result.state);
      const color = gameState.turn;

      setBoard(result.board);
      setGameState(result.state);
      setLastMove({ from, to });
      setStatus(nextStatus);
      setMoves((prev) => [
        ...prev,
        {
          san: result.san,
          color,
          txId,
          explorerUrl: wallet.explorerUrl(txId),
        },
      ]);
      clearSelection();
    } catch (e) {
      setMoveError(e && e.message ? e.message : String(e));
    } finally {
      setBroadcasting(false);
    }
  };

  const onSquareClick = ({ r, c }) => {
    if (broadcasting || gameOver) return;

    const piece = board[r][c];

    // Clicking a legal destination for the selected piece.
    if (selected && legalDests.some((d) => d.r === r && d.c === c)) {
      commitMove(selected, { r, c });
      return;
    }

    // Selecting one of your own pieces.
    if (piece && piece.color === gameState.turn) {
      setSelected({ r, c });
      setLegalDests(legalMoves(board, { r, c }, gameState));
      setMoveError(null);
      return;
    }

    // Otherwise clear.
    clearSelection();
  };

  const newGame = () => {
    setBoard(initialBoard());
    setGameState(initialState());
    setMoves([]);
    setStatus('playing');
    setLastMove(null);
    setMoveError(null);
    clearSelection();
  };

  return (
    <div className="cx-app">
      <header className="cx-header">
        <div className="cx-brand">
          <span className="cx-logo">♛</span>
          <div>
            <h1 className="cx-title">Kaspa Chess</h1>
            <p className="cx-subtitle">every move is an on-chain move</p>
          </div>
        </div>
        <WalletWidget />
      </header>

      <main className="cx-main">
        <section className="cx-play">
          <GameStatus status={status} turn={gameState.turn} />

          <div className="cx-board-wrap">
            <Board
              board={board}
              selected={selected}
              legalDests={legalDests}
              onSquareClick={onSquareClick}
              lastMove={lastMove}
              inCheckSquare={inCheckSquare}
            />
            {broadcasting ? (
              <div className="cx-broadcast">
                <div className="cx-spinner" />
                <p>Broadcasting move on Kaspa L1...</p>
              </div>
            ) : null}
          </div>

          {moveError ? <div className="cx-move-error">{moveError}</div> : null}
        </section>

        <aside className="cx-sidebar">
          <div className="cx-card cx-fee-card">
            <h2 className="cx-card-title">On-chain moves</h2>
            <p className="cx-fee-text">
              Each move sends a {MOVE_FEE} KAS self-transaction from your wallet to
              itself. That pays the real Kaspa L1 fee and permanently records the
              move on chain - the board only updates once the transaction confirms.
            </p>
            <button type="button" className="cx-btn cx-btn-ghost" onClick={newGame}>
              New game
            </button>
          </div>

          <div className="cx-card">
            <MoveHistory moves={moves} />
          </div>
        </aside>
      </main>

      <footer className="cx-footer">
        <span>Keys generated locally in this browser. Never sent to any server.</span>
      </footer>
    </div>
  );
}
