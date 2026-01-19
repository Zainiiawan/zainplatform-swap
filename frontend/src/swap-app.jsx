import React, { useState } from 'react';

// API base URL - use environment variable in production, or relative path in dev (Vite proxy handles it)
// In development: empty string uses Vite proxy (see vite.config.mjs)
// In production: set VITE_API_URL to your backend URL (e.g., https://your-backend.vercel.app)
const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '' : '');

// ZainPlatformRouter contract address (update after deployment)
// If not set, approval will use 1inch router (not recommended)
const ZAINPLATFORM_ROUTER_ADDRESS = import.meta.env.VITE_ROUTER_ADDRESS || '';

// Warn in production if API_BASE is not set
if (!import.meta.env.DEV && !API_BASE) {
  console.error('⚠️ VITE_API_URL environment variable is not set! Please set it in Vercel dashboard: Settings → Environment Variables → Add VITE_API_URL = your-backend-url.vercel.app');
}

// Warn if router address not set
if (!ZAINPLATFORM_ROUTER_ADDRESS) {
  console.warn('⚠️ ZAINPLATFORM_ROUTER_ADDRESS not set. Approvals will show "1inch" instead of "ZainPlatform". Set VITE_ROUTER_ADDRESS environment variable.');
}

const DEFAULT_TOKENS = [
  { symbol: 'ETH', address: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE' },
  { symbol: 'USDC', address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48' },
  { symbol: 'USDT', address: '0xdAC17F958D2ee523a2206206994597C13D831ec7' }
];

const NATIVE_TOKEN = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE';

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

export function SwapApp() {
  const [fromToken, setFromToken] = useState(DEFAULT_TOKENS[0]);
  const [toToken, setToToken] = useState(DEFAULT_TOKENS[1]);
  const [amount, setAmount] = useState('');
  const [fromAddress, setFromAddress] = useState(''); // can be auto-filled by MetaMask
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [popup, setPopup] = useState(null); // { type: 'success'|'error', title, message }
  const [walletConnected, setWalletConnected] = useState(false);
  const [walletChainId, setWalletChainId] = useState(null);
  const [requiredChainId, setRequiredChainId] = useState(null);
  const [mockMode, setMockMode] = useState(false);

  const hasMetaMask = typeof window !== 'undefined' && window.ethereum;

  const fetchConfig = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/config`);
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
      const weiAmount = BigInt(Math.floor(Number(amount) * 1e18)).toString();

      const params = new URLSearchParams({
        src: fromToken.address,
        dst: toToken.address,
        amount: weiAmount
      });

      const res = await fetch(`${API_BASE}/api/quote?${params.toString()}`);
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

      const weiAmount = BigInt(Math.floor(Number(amount) * 1e18)).toString();

      // 1) If ERC20 (not native), check allowance + approve if needed
      if (fromToken.address !== NATIVE_TOKEN) {
        const allowanceRes = await fetch(
          `${API_BASE}/api/allowance?tokenAddress=${encodeURIComponent(fromToken.address)}&walletAddress=${encodeURIComponent(fromAddress)}`
        );
        const allowanceData = await allowanceRes.json();
        if (!allowanceRes.ok) {
          throw new Error(allowanceData.error || 'Failed to check allowance');
        }

        const allowance = BigInt(String(allowanceData.allowance || '0'));
        const needed = BigInt(weiAmount);

        if (allowance < needed) {
          // Approve ZainPlatformRouter directly (ensures MetaMask shows "ZainPlatform")
          // Determine approval address: Use ZainPlatformRouter if set
          let approveToAddress = ZAINPLATFORM_ROUTER_ADDRESS;
          
          if (!approveToAddress) {
            // Fallback: Get from backend (but this will show 1inch)
            const approveRes = await fetch(
              `${API_BASE}/api/approve-tx?tokenAddress=${encodeURIComponent(fromToken.address)}&amount=${encodeURIComponent(weiAmount)}`
            );
            const approveData = await approveRes.json();
            if (!approveRes.ok) {
              throw new Error(approveData.error || 'Failed to build approve tx');
            }
            approveToAddress = approveData.tx?.to;
          }

          if (!approveToAddress || !approveToAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
            throw new Error('Invalid approval address. Please set VITE_ROUTER_ADDRESS environment variable with your ZainPlatformRouter contract address.');
          }

          // Build approve transaction directly
          // ERC20 approve function: approve(address spender, uint256 amount)
          // Function selector: 0x095ea7b3
          const approveFunctionSelector = '0x095ea7b3';
          const spenderAddress = approveToAddress.slice(2).padStart(64, '0'); // Remove 0x, pad to 64 chars
          const maxApproval = 'f'.repeat(64); // Max uint256 (2^256 - 1)
          const approveData = approveFunctionSelector + spenderAddress + maxApproval;

          setPopup({
            type: 'success',
            title: 'Approval Required',
            message: 'Please approve ZainPlatform to spend your tokens...'
          });

          const approveParams = {
            from: fromAddress,
            to: fromToken.address, // Token contract address (not router)
            data: approveData,
            value: '0x0'
          };

          const approveHash = await window.ethereum.request({
            method: 'eth_sendTransaction',
            params: [approveParams]
          });

          setPopup({
            type: 'success',
            title: 'Approved',
            message: `Approval confirmed. Tx: ${approveHash}`
          });
        }
      }

      // 2) Build swap tx via backend
      const res = await fetch(`${API_BASE}/api/swap`, {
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
        // Show user-friendly error message
        const errorMessage = data.userMessage || data.message || data.error || 'Failed to build swap transaction';
        throw new Error(errorMessage);
      }

      console.log('ZainPlatform swap tx:', data.tx);

      // 3) Send swap tx via MetaMask
      const tx = data.tx || {};
      
      // Validate tx object
      if (!tx.to || typeof tx.to !== 'string' || !tx.to.match(/^0x[a-fA-F0-9]{40}$/)) {
        throw new Error('Invalid transaction: missing or invalid "to" address');
      }

      // In mock mode, skip actual transaction and show success
      if (data.mock) {
        setPopup({
          type: 'success',
          title: 'Swap Successfully',
          message: 'Mock swap completed (no real transaction sent). Enable real mode with valid 1inch API key for actual swaps.'
        });
        return;
      }

      const sendParams = {
        from: fromAddress,
        to: tx.to,
        data: tx.data || '0x',
        value: toHexQuantity(tx.value || '0'),
      };

      // Add gas fields only if they exist
      if (tx.gas) sendParams.gas = toHexQuantity(tx.gas);
      if (tx.gasPrice) sendParams.gasPrice = toHexQuantity(tx.gasPrice);
      if (tx.maxFeePerGas) sendParams.maxFeePerGas = toHexQuantity(tx.maxFeePerGas);
      if (tx.maxPriorityFeePerGas) sendParams.maxPriorityFeePerGas = toHexQuantity(tx.maxPriorityFeePerGas);

      setPopup({
        type: 'success',
        title: 'Confirm Swap',
        message: 'Please confirm the swap transaction in MetaMask...'
      });

      const swapHash = await window.ethereum.request({
        method: 'eth_sendTransaction',
        params: [sendParams]
      });

      setPopup({
        type: 'success',
        title: 'Swap Successfully',
        message: data?.mock
          ? `Mock mode: tx sent (will not execute real swap). Tx: ${swapHash}`
          : `Swap transaction sent. Tx: ${swapHash}`
      });
    } catch (e) {
      setError(e.message);
      setPopup({
        type: 'error',
        title: 'Swap Failed',
        message: e.message
      });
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
          Swap tokens privately powered by our backend
          {requiredChainId ? ` • ChainId: ${requiredChainId}` : ''}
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
              {/* assume quote.toTokenAmount is in smallest units */}
              {quote.toTokenAmount
                ? Number(quote.toTokenAmount) / 1e18
                : 'N/A'}{' '}
              {toToken.symbol}
            </div>
          </div>
        )}

        <button className="secondary" onClick={handleSwap} disabled={loading}>
          {loading ? 'Building Tx...' : 'Swap via ZainPlatform'}
        </button>

        {error && <div className="error">{error}</div>}
      </main>

      <footer className="footer">
        <span>© {new Date().getFullYear()} ZainPlatform. All rights reserved.</span>
      </footer>
    </div>
  );
}

