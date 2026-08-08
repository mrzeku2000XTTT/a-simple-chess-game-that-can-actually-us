import React, { useEffect, useState } from 'react';
import useWallet from '../hooks/useWallet.js';

function truncate(addr) {
  if (!addr) return '';
  if (addr.length <= 14) return addr;
  return addr.slice(0, 8) + '...' + addr.slice(-4);
}

export default function WalletWidget() {
  const wallet = useWallet();
  const { state, price } = wallet;
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('receive');

  const connected = state.connected;
  const balance = Number(state.balance || 0);
  const usd = price ? balance * price : 0;

  // data-ttt-wallet on the OUTERMOST element suppresses the kit's floating
  // fallback pill so there is never a duplicate/overlapping button.
  return (
    <div className="w-root" data-ttt-wallet>
      {connected ? (
        <button
          type="button"
          className="w-pill w-pill-connected"
          onClick={() => {
            setTab('receive');
            setOpen(true);
          }}
        >
          <span className="w-pill-dot" />
          <span className="w-pill-label">TTT Kaspa</span>
          <span className="w-pill-addr">{truncate(state.address)}</span>
          <span className="w-pill-bal">
            {balance.toFixed(2)} KAS
            {price ? <em> - ${usd.toFixed(2)}</em> : null}
          </span>
        </button>
      ) : (
        <button
          type="button"
          className="w-pill w-pill-connect"
          onClick={() => {
            setTab('setup');
            setOpen(true);
          }}
        >
          <span className="w-pill-dot" />
          <span>TTT Kaspa - Connect</span>
        </button>
      )}

      {open ? (
        <WalletModal
          wallet={wallet}
          tab={tab}
          setTab={setTab}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}

function WalletModal({ wallet, tab, setTab, onClose }) {
  const { state } = wallet;
  const connected = state.connected;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="w-overlay" onClick={onClose}>
      <div
        className="w-modal"
        role="dialog"
        aria-modal="true"
        aria-label="TTT Kaspa wallet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-modal-head">
          <h2>TTT Kaspa</h2>
          <button type="button" className="w-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        {connected ? (
          <>
            <div className="w-tabs">
              <TabBtn id="receive" tab={tab} setTab={setTab}>Receive</TabBtn>
              <TabBtn id="send" tab={tab} setTab={setTab}>Send</TabBtn>
              <TabBtn id="export" tab={tab} setTab={setTab}>Export</TabBtn>
            </div>
            {tab === 'receive' ? <ReceivePanel wallet={wallet} /> : null}
            {tab === 'send' ? <SendPanel wallet={wallet} /> : null}
            {tab === 'export' ? <ExportPanel wallet={wallet} /> : null}
          </>
        ) : (
          <SetupPanel wallet={wallet} />
        )}

        <p className="w-note">
          Keys generated locally in this browser. Never sent to any server.
        </p>
      </div>
    </div>
  );
}

function TabBtn({ id, tab, setTab, children }) {
  return (
    <button
      type="button"
      className={'w-tab ' + (tab === id ? 'w-tab-active' : '')}
      onClick={() => setTab(id)}
    >
      {children}
    </button>
  );
}

function SetupPanel({ wallet }) {
  const [mode, setMode] = useState('choose');
  const [mnemonic, setMnemonic] = useState('');
  const [watchAddr, setWatchAddr] = useState('');
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const doCreate = async () => {
    setErr(null);
    setBusy(true);
    try {
      const res = await wallet.createWallet();
      setCreated(res);
    } catch (e) {
      setErr(e && e.message ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const doImport = async () => {
    setErr(null);
    setBusy(true);
    try {
      await wallet.importWallet(mnemonic.trim());
    } catch (e) {
      setErr(e && e.message ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const doWatch = () => {
    setErr(null);
    try {
      window.TTTWallet.watch(watchAddr.trim());
    } catch (e) {
      setErr(e && e.message ? e.message : String(e));
    }
  };

  if (created) {
    return (
      <div className="w-panel">
        <div className="w-warn">
          Save this seed phrase now. It cannot be recovered. Anyone with it
          controls your funds.
        </div>
        <div className="w-seed">{created.mnemonic}</div>
        <button
          type="button"
          className="w-btn w-btn-ghost"
          onClick={() => {
            navigator.clipboard && navigator.clipboard.writeText(created.mnemonic);
          }}
        >
          Copy seed phrase
        </button>
        <button
          type="button"
          className="w-btn w-btn-primary"
          onClick={() => setCreated(null)}
        >
          I saved it - continue
        </button>
      </div>
    );
  }

  return (
    <div className="w-panel">
      {mode === 'choose' ? (
        <>
          <button
            type="button"
            className="w-btn w-btn-primary"
            onClick={doCreate}
            disabled={busy}
          >
            {busy ? 'Creating...' : 'Create a new wallet'}
          </button>
          <button
            type="button"
            className="w-btn w-btn-ghost"
            onClick={() => setMode('import')}
          >
            Import a seed phrase
          </button>
          <button
            type="button"
            className="w-btn w-btn-ghost"
            onClick={() => setMode('watch')}
          >
            Watch an address
          </button>
        </>
      ) : null}

      {mode === 'import' ? (
        <>
          <label className="w-field-label">Seed phrase</label>
          <textarea
            className="w-input w-textarea"
            placeholder="12 word seed phrase"
            value={mnemonic}
            onChange={(e) => setMnemonic(e.target.value)}
          />
          <button
            type="button"
            className="w-btn w-btn-primary"
            onClick={doImport}
            disabled={busy || !mnemonic.trim()}
          >
            {busy ? 'Importing...' : 'Import'}
          </button>
          <button
            type="button"
            className="w-btn w-btn-ghost"
            onClick={() => setMode('choose')}
          >
            Back
          </button>
        </>
      ) : null}

      {mode === 'watch' ? (
        <>
          <label className="w-field-label">Kaspa address</label>
          <input
            className="w-input"
            placeholder="kaspa:qz..."
            value={watchAddr}
            onChange={(e) => setWatchAddr(e.target.value)}
          />
          <button
            type="button"
            className="w-btn w-btn-primary"
            onClick={doWatch}
            disabled={!watchAddr.trim()}
          >
            Watch
          </button>
          <button
            type="button"
            className="w-btn w-btn-ghost"
            onClick={() => setMode('choose')}
          >
            Back
          </button>
        </>
      ) : null}

      {err ? <div className="w-error">{err}</div> : null}
    </div>
  );
}

function ReceivePanel({ wallet }) {
  const { state } = wallet;
  const [copied, setCopied] = useState(false);
  const qr =
    window.TTTWallet && typeof window.TTTWallet.receiveQR === 'function'
      ? window.TTTWallet.receiveQR(null, 200)
      : null;

  const copy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(state.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="w-panel w-receive">
      {qr ? <img className="w-qr" src={qr} alt="Receive QR code" /> : null}
      <div className="w-addr-box">{state.address}</div>
      <button type="button" className="w-btn w-btn-primary" onClick={copy}>
        {copied ? 'Copied' : 'Copy address'}
      </button>
    </div>
  );
}

function SendPanel({ wallet }) {
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [txId, setTxId] = useState(null);

  const doSend = async () => {
    setErr(null);
    setTxId(null);
    const cleanTo = to.trim();
    const amt = Number(amount);
    if (!wallet.isValidAddress(cleanTo)) {
      setErr('Enter a valid kaspa:... address.');
      return;
    }
    if (!(amt > 0)) {
      setErr('Enter an amount greater than 0.');
      return;
    }
    setBusy(true);
    try {
      const id = await wallet.send(cleanTo, amt);
      setTxId(id);
      setTo('');
      setAmount('');
    } catch (e) {
      setErr(e && e.message ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-panel">
      <label className="w-field-label">Recipient</label>
      <input
        className="w-input"
        placeholder="kaspa:qz..."
        value={to}
        onChange={(e) => setTo(e.target.value)}
      />
      <label className="w-field-label">Amount (KAS)</label>
      <input
        className="w-input"
        type="number"
        min="0"
        step="0.00000001"
        placeholder="0.00"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      <button
        type="button"
        className="w-btn w-btn-primary"
        onClick={doSend}
        disabled={busy}
      >
        {busy ? 'Sending...' : 'Send KAS'}
      </button>
      {txId ? (
        <div className="w-success">
          Sent -{' '}
          <a
            href={wallet.explorerUrl(txId)}
            target="_blank"
            rel="noopener noreferrer"
          >
            view on explorer
          </a>
        </div>
      ) : null}
      {err ? <div className="w-error">{err}</div> : null}
    </div>
  );
}

function ExportPanel({ wallet }) {
  const { state } = wallet;
  const watchOnly = state.mode === 'watch';
  const [reveal, setReveal] = useState(null); // { kind, value }
  const [err, setErr] = useState(null);

  const showSeed = async () => {
    setErr(null);
    try {
      const v = await wallet.exportMnemonic();
      if (!v) {
        setReveal({ kind: 'Seed phrase', value: 'not available' });
      } else {
        setReveal({ kind: 'Seed phrase', value: v });
      }
    } catch (e) {
      setErr(e && e.message ? e.message : String(e));
    }
  };

  const showKey = async () => {
    setErr(null);
    try {
      const v = await wallet.exportPrivateKey();
      if (!v) {
        setReveal({ kind: 'Private key', value: 'not available' });
      } else {
        setReveal({ kind: 'Private key', value: v });
      }
    } catch (e) {
      setErr(e && e.message ? e.message : String(e));
    }
  };

  return (
    <div className="w-panel">
      {watchOnly ? (
        <div className="w-warn">
          This is a watch-only wallet - export is not available.
        </div>
      ) : (
        <>
          <button type="button" className="w-btn w-btn-ghost" onClick={showSeed}>
            Export seed phrase
          </button>
          <button type="button" className="w-btn w-btn-ghost" onClick={showKey}>
            Export private key
          </button>
        </>
      )}

      {reveal ? (
        <div className="w-reveal">
          <div className="w-warn">
            {reveal.kind} - keep this secret, never share it.
          </div>
          <div className="w-seed">{reveal.value}</div>
          <button
            type="button"
            className="w-btn w-btn-ghost"
            onClick={() => setReveal(null)}
          >
            Hide
          </button>
        </div>
      ) : null}

      {err ? <div className="w-error">{err}</div> : null}

      <button
        type="button"
        className="w-btn w-btn-danger"
        onClick={() => wallet.disconnect()}
      >
        Disconnect
      </button>
    </div>
  );
}
