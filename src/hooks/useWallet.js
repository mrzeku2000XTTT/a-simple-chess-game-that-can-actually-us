import { useCallback, useEffect, useState } from 'react';

// React hook wrapping the injected global window.TTTWallet.
// Drives state from TTTWallet.onChange so sends/receives update the UI automatically.
export default function useWallet() {
  const [state, setState] = useState({
    address: null,
    mode: null,
    connected: false,
    balance: 0,
  });
  const [price, setPrice] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Subscribe to wallet state changes.
  useEffect(() => {
    const w = window.TTTWallet;
    if (!w) {
      setError('Kaspa wallet kit not loaded.');
      return undefined;
    }
    try {
      const s = w.getState();
      if (s) setState(s);
    } catch (e) {
      setError(e && e.message ? e.message : String(e));
    }
    const unsub = w.onChange((s) => {
      if (s) setState(s);
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  // Poll price every 30s.
  useEffect(() => {
    const w = window.TTTWallet;
    if (!w) return undefined;
    let active = true;
    const load = async () => {
      try {
        const p = await w.getPrice();
        if (active && typeof p === 'number' && !Number.isNaN(p)) setPrice(p);
      } catch (e) {
        // Non-fatal: keep last price.
      }
    };
    load();
    const id = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const guard = () => {
    const w = window.TTTWallet;
    if (!w) throw new Error('Kaspa wallet kit not loaded.');
    return w;
  };

  const run = useCallback(async (fn) => {
    setLoading(true);
    setError(null);
    try {
      const w = guard();
      return await fn(w);
    } catch (e) {
      const msg = e && e.message ? e.message : String(e);
      setError(msg);
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  const connect = useCallback(() => run((w) => w.connect()), [run]);
  const createWallet = useCallback(() => run((w) => w.createWallet()), [run]);
  const importWallet = useCallback((m) => run((w) => w.importWallet(m)), [run]);
  const disconnect = useCallback(() => run((w) => w.disconnect()), [run]);
  const send = useCallback((to, amt) => run((w) => w.send(to, amt)), [run]);
  const exportMnemonic = useCallback(() => run((w) => w.exportMnemonic()), [run]);
  const exportPrivateKey = useCallback(() => run((w) => w.exportPrivateKey()), [run]);
  const refreshBalance = useCallback(() => run((w) => w.refreshBalance()), [run]);
  const receiveQR = useCallback((amt) => run((w) => w.receiveQR(amt)), [run]);

  const isValidAddress = useCallback((a) => {
    const w = window.TTTWallet;
    if (!w || typeof w.isValidAddress !== 'function') return false;
    try {
      return w.isValidAddress(a);
    } catch (e) {
      return false;
    }
  }, []);

  const explorerUrl = useCallback((txId) => {
    const w = window.TTTWallet;
    if (!w || typeof w.explorerUrl !== 'function') return '#';
    try {
      return w.explorerUrl(txId);
    } catch (e) {
      return '#';
    }
  }, []);

  return {
    state,
    price,
    loading,
    error,
    connect,
    createWallet,
    importWallet,
    disconnect,
    send,
    exportMnemonic,
    exportPrivateKey,
    refreshBalance,
    receiveQR,
    isValidAddress,
    explorerUrl,
  };
}
