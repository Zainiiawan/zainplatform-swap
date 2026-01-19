// Vercel serverless function wrapper for Express app
const express = require('express');
const axios = require('axios');
const cors = require('cors');

// Try to load encodeSwap helper (optional - only needed if custom router is enabled)
let encodeSwapCallEthers;
try {
  encodeSwapCallEthers = require('../utils/encodeSwap').encodeSwapCallEthers;
} catch (e) {
  console.warn('encodeSwap helper not available. Custom router will be disabled.');
  encodeSwapCallEthers = null;
}

const app = express();
app.use(express.json());
app.use(cors());

// Basic config
const ONEINCH_API_BASE = process.env.ONEINCH_API_BASE || 'https://api.1inch.dev';
const ONEINCH_API_KEY = process.env.ONEINCH_API_KEY || '';
const ONEINCH_CHAIN_ID = process.env.ONEINCH_CHAIN_ID || '1';
const MOCK_MODE = process.env.MOCK_MODE === 'true';
const ZAINPLATFORM_ROUTER_ADDRESS = process.env.ZAINPLATFORM_ROUTER_ADDRESS || '';
const USE_CUSTOM_ROUTER = ZAINPLATFORM_ROUTER_ADDRESS && ZAINPLATFORM_ROUTER_ADDRESS.length > 0;

// Simple mock responses
function mockResponse(path, params) {
  const now = Date.now();
  if (path === '/quote') {
    return {
      mock: true,
      platform: 'ZainPlatform (mock)',
      fromTokenAmount: params.amount || '0',
      toTokenAmount: params.amount ? String(Math.floor(Number(params.amount) * 0.99)) : '0',
      estimatedGas: '150000',
      updatedAt: now
    };
  }
  if (path === '/swap') {
    return {
      mock: true,
      platform: 'ZainPlatform (mock)',
      tx: {
        to: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
        data: '0x' + '0'.repeat(64),
        value: '0',
        gas: '250000',
        gasPrice: '20000000000'
      },
      note: 'This is mock data. No real swap executed.',
      updatedAt: now
    };
  }
  if (path === '/approve/allowance') {
    return {
      mock: true,
      platform: 'ZainPlatform (mock)',
      allowance: '0',
      updatedAt: now
    };
  }
  if (path === '/approve/transaction') {
    return {
      mock: true,
      platform: 'ZainPlatform (mock)',
      to: params.tokenAddress || '0x0000000000000000000000000000000000000000',
      data: '0x095ea7b3' + '0'.repeat(64),
      value: '0',
      gas: '50000',
      gasPrice: '20000000000',
      updatedAt: now
    };
  }
  return { mock: true, platform: 'ZainPlatform (mock)', updatedAt: now };
}

// Helper to call 1inch API
async function callOneInch(path, params = {}) {
  if (MOCK_MODE) {
    return mockResponse(path, params);
  }
  if (!ONEINCH_API_KEY || ONEINCH_API_KEY.trim() === '') {
    throw new Error('ONEINCH_API_KEY is not set in environment');
  }
  const url = `${ONEINCH_API_BASE}/swap/v6.0/${ONEINCH_CHAIN_ID}${path}`;
  const response = await axios.get(url, {
    params,
    headers: {
      Authorization: `Bearer ${ONEINCH_API_KEY}`
    }
  });
  return response.data;
}

// Routes
app.get('/', (req, res) => {
  res.json({ name: 'ZainPlatform Swap API', status: 'ok' });
});

app.get('/api/config', (req, res) => {
  res.json({
    platform: 'ZainPlatform',
    chainId: Number(ONEINCH_CHAIN_ID),
    mock: MOCK_MODE
  });
});

app.get('/api/allowance', async (req, res) => {
  try {
    const { tokenAddress, walletAddress } = req.query;
    if (!tokenAddress || !walletAddress) {
      return res.status(400).json({ error: 'tokenAddress, walletAddress are required' });
    }
    const data = await callOneInch('/approve/allowance', { tokenAddress, walletAddress });
    res.json({ platform: 'ZainPlatform', ...data });
  } catch (err) {
    console.error('Allowance error:', err.response?.data || err.message);
    res.status(500).json({ error: 'Failed to fetch allowance', details: err.response?.data || err.message });
  }
});

app.get('/api/approve-tx', async (req, res) => {
  try {
    const { tokenAddress, amount } = req.query;
    if (!tokenAddress) {
      return res.status(400).json({ error: 'tokenAddress is required' });
    }
    const data = await callOneInch('/approve/transaction', { tokenAddress, amount });
    res.json({
      platform: 'ZainPlatform',
      tx: data.tx || data,
      mock: Boolean(data.mock)
    });
  } catch (err) {
    console.error('ApproveTx error:', err.response?.data || err.message);
    res.status(500).json({ error: 'Failed to build approve transaction', details: err.response?.data || err.message });
  }
});

app.get('/api/quote', async (req, res) => {
  try {
    const { src, dst, amount, fromAddress, slippage } = req.query;
    if (!src || !dst || !amount) {
      return res.status(400).json({ error: 'src, dst, amount are required' });
    }
    const data = await callOneInch('/quote', { src, dst, amount, fromAddress, slippage });
    res.json({ platform: 'ZainPlatform', ...data });
  } catch (err) {
    console.error('Quote error:', err.response?.data || err.message);
    const errorMsg = err.message || 'Failed to fetch quote';
    const details = err.response?.data || err.message;
    if (errorMsg.includes('ONEINCH_API_KEY')) {
      return res.status(500).json({ 
        error: 'API Key Missing', 
        message: 'Please add your 1inch API key to backend/.env file',
        instructions: 'See API_KEY_SETUP.md for step-by-step guide',
        portal: 'https://portal.1inch.dev/'
      });
    }
    res.status(500).json({ error: 'Failed to fetch quote', details });
  }
});

app.post('/api/swap', async (req, res) => {
  try {
    const { src, dst, amount, fromAddress, slippage, receiver, referrer } = req.body;
    if (!src || !dst || !amount || !fromAddress) {
      return res.status(400).json({ error: 'src, dst, amount, fromAddress are required' });
    }
    console.log('[ZainPlatform][SWAP] request', {
      src, dst, amount, fromAddress, slippage: slippage ?? null, receiver: receiver ?? null, referrer: referrer ?? null, mock: MOCK_MODE
    });
    // 1inch API requires slippage or minReturn - default to 1% if not provided
    const slippageValue = slippage || '1'; // Default 1% slippage
    
    const data = await callOneInch('/swap', { src, dst, amount, fromAddress, slippage: slippageValue, receiver, referrer });
    
    // Validate response
    if (!data || !data.tx) {
      throw new Error('Invalid response from 1inch API: missing tx object. Response: ' + JSON.stringify(data));
    }
    
    // If custom router is enabled, wrap the swap call
    let finalTx = data.tx;
    
    // IMPORTANT: Use ZainPlatformRouter address for ALL swaps (real or mock)
    // This ensures MetaMask shows "ZainPlatform" instead of "1inch"
    if (USE_CUSTOM_ROUTER && encodeSwapCallEthers && data.tx.data) {
      try {
        // Encode 1inch calldata into ZainPlatformRouter.swap() call
        const encodedData = encodeSwapCallEthers(data.tx.data);
        
        finalTx = {
          ...data.tx,
          to: ZAINPLATFORM_ROUTER_ADDRESS,  // Use our router instead of 1inch
          data: encodedData  // Wrapped swap() call
        };
        
        console.log('[ZainPlatform][SWAP] Using ZainPlatformRouter:', ZAINPLATFORM_ROUTER_ADDRESS);
      } catch (e) {
        console.error('[ZainPlatform][SWAP] Failed to encode swap call:', e.message, e.stack);
        // Fallback to 1inch router if encoding fails
        finalTx = data.tx;
      }
    } else {
      console.log('[ZainPlatform][SWAP] Using 1inch router directly (custom router not enabled)');
    }
    
    // Ensure finalTx has required fields
    if (!finalTx.to || !finalTx.data) {
      throw new Error('Invalid final transaction object: missing to or data');
    }
    
    res.json({
      platform: 'ZainPlatform',
      message: 'Swap built successfully',
      tx: finalTx,
      mock: Boolean(data.mock),
      router: USE_CUSTOM_ROUTER ? 'ZainPlatformRouter' : '1inch'
    });
  } catch (err) {
    console.error('Swap error:', err);
    console.error('Error stack:', err.stack);
    console.error('Error response:', err.response?.data);
    
    const errorMsg = err.message || 'Failed to build swap transaction';
    const errorData = err.response?.data || {};
    const errorDescription = errorData.description || errorMsg;
    
    // Handle 1inch API errors gracefully
    if (err.response?.status === 400) {
      // Balance errors
      if (errorDescription.includes('Not enough') || errorDescription.includes('balance')) {
        return res.status(400).json({
          error: 'Insufficient Balance',
          message: errorDescription,
          userMessage: 'Your wallet does not have enough balance for this swap. Please check your wallet balance.',
          details: errorData
        });
      }
      
      // Other 400 errors from 1inch
      return res.status(400).json({
        error: 'Swap Request Invalid',
        message: errorDescription,
        userMessage: errorDescription,
        details: errorData
      });
    }
    
    if (errorMsg.includes('ONEINCH_API_KEY')) {
      return res.status(500).json({ 
        error: 'API Key Missing', 
        message: 'Please add your 1inch API key to backend/.env file',
        instructions: 'See API_KEY_SETUP.md for step-by-step guide',
        portal: 'https://portal.1inch.dev/'
      });
    }
    
    // More detailed error response
    res.status(500).json({ 
      error: 'Failed to build swap transaction', 
      message: errorMsg,
      userMessage: errorDescription,
      details: errorData,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
});

module.exports = app;
