import React, { useState } from 'react';
import { ethers } from 'ethers';

const API_BASE_DEFAULT = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '' : '');
const ZAINPLATFORM_ROUTER_ADDRESS = import.meta.env.VITE_ROUTER_ADDRESS || '';

const DEFAULT_TOKENS = [
  { symbol: 'ETH', address: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE' },
  { symbol: 'USDC', address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48' },
  { symbol: 'USDT', address: '0xdAC17F958D2ee523a2206206994597C13D831ec7' }
];

const NATIVE_TOKEN = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE';

const ERC20_ABI = [
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function balanceOf(address owner) view returns (uint256)',
  'function decimals() view returns (uint8)'
];

function toHexQuantity(value) {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string' && value.startsWith('0x')) return value;
  try {
    const n = BigInt(String(value));
    return '0x' + n.toString(16);
  } catch {
    return undefined;
  }
}

async function getTokenDecimals(provider, tokenAddress) {
  const token = new ethers.Contract(tokenAddress, ERC20_ABI, provider);
  const decimals = await token.decimals();
  return Number(decimals);
}

function parseInputAmountToUnits(amountInput, decimals) {
  const s = String(amountInput ?? '').trim();
  if (!s) return null;
  return ethers.parseUnits(s, decimals);
}

export function SwapApp({ apiBase: apiBaseProp } = {}) {
  const apiBase = apiBaseProp || API_BASE_DEFAULT;
  const [fromToken, setFromToken] = useState(DEFAULT_TOKENS[0]);
  const [toToken, setToToken] = useState(DEFAULT_TOKENS[1]);
  const [amount, setAmount] = useState('');
  const [fromAddress, setFromAddress] = useState('');
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [popup, setPopup] = useState(null);
  const [walletConnected, setWalletConnected] = useState(false);
  const [walletChainId, setWalletChainId] = useState(null);
  const [requiredChainId, setRequiredChainId] = useState(null);
  const [mockMode, setMockMode] = useState(false);

  const hasMetaMask = typeof window !== 'undefined' && window.ethereum;

  const fetchConfig = async () => {
    try {
      const res = await fetch(`${apiBase}/api/config`);
      const data = await res.json();
      if (res.ok) {
        setRequiredChainId(data.chainId);
        setMockMode(Boolean(data.mock));
      }
    } catch {
      // ignore
    }
  };

  const connectMetaMask = async () => {
    setError('');
    setPopup(null);

    if (!hasMetaMask) {
      setPopup({
        type: 'error',
        title: 'MetaMask Not Found',
        message: 'Please install MetaMask extension to connect your wallet.'
      });
      return;
    }

    try {
      setLoading(true);
      await fetchConfig();
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      const addr = accounts?.[0] || '';
      const chainHex = await window.ethereum.request({ method: 'eth_chainId' });

      setFromAddress(addr);
      setWalletConnected(Boolean(addr));
      setWalletChainId(parseInt(chainHex, 16));

      setPopup({
        type: 'success',
        title: 'Wallet Connected',
        message: addr ? `Connected: ${addr}` : 'Connected'
      });
    } catch (e) {
      setPopup({ type: 'error', title: 'Connect Failed', message: e.message });
    } finally {
      setLoading(false);
    }
  };

  const switchNetworkIfNeeded = async () => {
    if (!hasMetaMask) return false;
    if (!requiredChainId) return true;
    if (walletChainId === requiredChainId) return true;

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: toHexQuantity(requiredChainId) }]
      });
      const chainHex = await window.ethereum.request({ method: 'eth_chainId' });
      setWalletChainId(parseInt(chainHex, 16));
      return true;
    } catch (e) {
      setPopup({
        type: 'error',
        title: 'Wrong Network',
        message: `Please switch MetaMask network to chainId ${requiredChainId}. (${e.message})`
      });
      return false;
    }
  };

  const handleGetQuote = async () => {
    setError('');
    setQuote(null);
    setPopup(null);

    if (!amount || Number(amount) <= 0) {
      setError('Please enter a valid amount.');
      return;
    }

    try {
      setLoading(true);
      const provider = hasMetaMask ? new ethers.BrowserProvider(window.ethereum) : null;
      const decimals =
        fromToken.address === NATIVE_TOKEN
          ? 18
          : provider
            ? await getTokenDecimals(provider, fromToken.address)
            : 18;

      const units = parseInputAmountToUnits(amount, decimals);
      if (!units || units <= 0n) {
        throw new Error('Please enter a valid amount.');
      }
      const weiAmount = units.toString();

      const params = new URLSearchParams({
        src: fromToken.address,
        dst: toToken.address,
        amount: weiAmount
      });

      const res = await fetch(`${apiBase}/api/quote?${params.toString()}`);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to get quote');
      }

      setQuote(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSwap = async () => {
    setError('');
    setPopup(null);

    if (!hasMetaMask) {
      setPopup({
        type: 'error',
        title: 'MetaMask Not Found',
        message: 'Please install MetaMask extension.'
      });
      return;
    }

    if (!walletConnected || !fromAddress) {
      await connectMetaMask();
      if (!fromAddress) return;
    }

    if (!amount || Number(amount) <= 0) {
      setError('Please enter a valid amount.');
      return;
    }

    try {
      setLoading(true);
      await fetchConfig();
      const okNetwork = await switchNetworkIfNeeded();
      if (!okNetwork) return;

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const owner = fromAddress || (await signer.getAddress());

      const decimals =
        fromToken.address === NATIVE_TOKEN ? 18 : await getTokenDecimals(provider, fromToken.address);
      const units = parseInputAmountToUnits(amount, decimals);
      if (!units || units <= 0n) {
        throw new Error('Please enter a valid amount.');
      }
      const weiAmount = units.toString();

      if (fromToken.address !== NATIVE_TOKEN) {
        const token = new ethers.Contract(fromToken.address, ERC20_ABI, signer);
        const needed = units;

        // Determine spender (our router if set; otherwise ask backend/1inch for spender)
        let spender = ZAINPLATFORM_ROUTER_ADDRESS;
        if (!spender) {
          const approveRes = await fetch(
            `${apiBase}/api/approve-tx?tokenAddress=${encodeURIComponent(fromToken.address)}&amount=${encodeURIComponent(weiAmount)}`
          );
          const approveData = await approveRes.json();
          if (!approveRes.ok) {
            throw new Error(approveData.error || 'Failed to get spender address');
          }
          spender = approveData.tx?.to || '';
        }

        if (!spender || !spender.match(/^0x[a-fA-F0-9]{40}$/)) {
          throw new Error('Invalid spender address');
        }

        // ALWAYS show approval popup so user can see exact spending cap
        setPopup({
          type: 'success',
          title: 'Approval Required',
          message: 'Please approve only the amount needed for this swap...'
        });

        // Approve exactly the swap amount (no unlimited approval)
        // Some tokens (e.g., USDT) require allowance to be set to 0 before updating it.
        const currentAllowance = await token.allowance(owner, spender);
        try {
          if (currentAllowance > 0n) {
            const resetTx = await token.approve(spender, 0);
            await resetTx.wait();
          }
          const tx = await token.approve(spender, needed);
          await tx.wait();
        } catch (e) {
          // User cancelled approval in MetaMask
          if (
            e?.code === 4001 ||
            e?.code === 'ACTION_REJECTED' ||
            e?.message?.toLowerCase?.().includes('user rejected') ||
            e?.message?.toLowerCase?.().includes('user denied') ||
            e?.message?.toLowerCase?.().includes('user cancelled')
          ) {
            setPopup({
              type: 'error',
              title: 'Approval Cancelled',
              message: 'You cancelled the approval in your wallet.'
            });
            return;
          }
          throw e;
        }

        setPopup({
          type: 'success',
          title: 'Approved',
          message: 'Approval confirmed (exact amount).'
        });
      }

      setPopup({
        type: 'success',
        title: 'Building Swap',
        message: 'Preparing swap transaction...'
      });

      const res = await fetch(`${apiBase}/api/swap`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          src: fromToken.address,
          dst: toToken.address,
          amount: weiAmount,
          fromAddress
        })
      });

      const data = await res.json();

      if (!res.ok) {
        const errorMessage = data.message || data.error || 'Failed to build swap transaction';
        
        if (data.error === 'Insufficient Balance' || errorMessage.includes('balance')) {
          setPopup({
            type: 'error',
            title: 'Insufficient Balance',
            message: errorMessage
          });
          setLoading(false);
          return;
        }
        
        throw new Error(errorMessage);
      }

      const tx = data.tx || {};
      
      if (!tx.to || typeof tx.to !== 'string' || !tx.to.match(/^0x[a-fA-F0-9]{40}$/)) {
        throw new Error('Invalid transaction: missing or invalid "to" address');
      }

      if (data.mock) {
        setPopup({
          type: 'success',
          title: 'Swap Successfully',
          message: 'Mock swap completed (no real transaction sent).'
        });
        setLoading(false);
        return;
      }

      const sendParams = {
        from: fromAddress,
        to: tx.to,
        data: tx.data || '0x',
        value: toHexQuantity(tx.value || '0'),
      };

      if (tx.gas) sendParams.gas = toHexQuantity(tx.gas);
      if (tx.gasPrice) sendParams.gasPrice = toHexQuantity(tx.gasPrice);
      if (tx.maxFeePerGas) sendParams.maxFeePerGas = toHexQuantity(tx.maxFeePerGas);
      if (tx.maxPriorityFeePerGas) sendParams.maxPriorityFeePerGas = toHexQuantity(tx.maxPriorityFeePerGas);

      setPopup({
        type: 'success',
        title: 'Confirm Swap',
        message: 'Please confirm the swap transaction in MetaMask...'
      });

      await new Promise(resolve => setTimeout(resolve, 200));

      const swapHash = await window.ethereum.request({
        method: 'eth_sendTransaction',
        params: [sendParams]
      });

      setPopup({
        type: 'success',
        title: 'Swap Successfully',
        message: `Swap transaction sent. Tx: ${swapHash}`
      });
    } catch (e) {
      if (e.code === 4001 || e.message?.includes('User rejected') || e.message?.includes('user denied') || e.message?.includes('User cancelled')) {
        setPopup({
          type: 'error',
          title: 'Transaction Cancelled',
          message: 'You cancelled the transaction in MetaMask.'
        });
      } else {
        setError(e.message);
        setPopup({
          type: 'error',
          title: 'Swap Failed',
          message: e.message || 'Failed to execute swap. Please try again.'
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container">
      {popup && (
        <div className="popup-overlay" onClick={() => setPopup(null)}>
          <div className="popup" onClick={(e) => e.stopPropagation()}>
            <div className={`popup-badge ${popup.type}`}>
              {popup.type === 'success' ? 'Success' : 'Error'}
            </div>
            <div className="popup-title">{popup.title}</div>
            <div className="popup-message">{popup.message}</div>
            <button className="primary" onClick={() => setPopup(null)}>
              OK
            </button>
          </div>
        </div>
      )}
      <header className="header">
        <div className="header-top">
          <div className="logo">ZainPlatform</div>
          <button className="connect" onClick={connectMetaMask} disabled={loading}>
            {walletConnected ? 'Wallet Connected' : 'Connect MetaMask'}
          </button>
        </div>
        <div className="tagline">
          {requiredChainId ? `ChainId: ${requiredChainId}` : ''}
          {mockMode ? ' • MOCK' : ''}
        </div>
      </header>

      <main className="swap-card">
        <h1>Token Swap</h1>

        <div className="field">
          <label>From wallet address</label>
          <input
            placeholder="0x..."
            value={fromAddress}
            onChange={(e) => setFromAddress(e.target.value)}
          />
        </div>

        <div className="row">
          <div className="field">
            <label>From</label>
            <select
              value={fromToken.symbol}
              onChange={(e) =>
                setFromToken(DEFAULT_TOKENS.find((t) => t.symbol === e.target.value))
              }
            >
              {DEFAULT_TOKENS.map((t) => (
                <option key={t.symbol} value={t.symbol}>
                  {t.symbol}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>To</label>
            <select
              value={toToken.symbol}
              onChange={(e) =>
                setToToken(DEFAULT_TOKENS.find((t) => t.symbol === e.target.value))
              }
            >
              {DEFAULT_TOKENS.map((t) => (
                <option key={t.symbol} value={t.symbol}>
                  {t.symbol}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label>Amount ({fromToken.symbol})</label>
          <input
            type="number"
            min="0"
            step="0.0001"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.0"
          />
        </div>

        <button className="primary" onClick={handleGetQuote} disabled={loading}>
          {loading ? 'Loading quote...' : 'Get Quote'}
        </button>

        {quote && (
          <div className="quote-box">
            <div className="quote-title">Estimated Output</div>
            <div className="quote-value">
              {quote.toTokenAmount
                ? Number(quote.toTokenAmount) / 1e18
                : 'N/A'}{' '}
              {toToken.symbol}
            </div>
            {quote.estimatedGas && (
              <div className="quote-gas" style={{ marginTop: '10px', fontSize: '0.9em', color: '#666' }}>
                Estimated Gas: ~{Number(quote.estimatedGas).toLocaleString()} units
              </div>
            )}
          </div>
        )}

        <button className="secondary" onClick={handleSwap} disabled={loading}>
          {loading ? 'Building Tx...' : 'Swap'}
        </button>

        {error && <div className="error">{error}</div>}
      </main>

      <footer className="footer">
        <span>© {new Date().getFullYear()} ZainPlatform. All rights reserved.</span>
      </footer>
    </div>
  );
}

