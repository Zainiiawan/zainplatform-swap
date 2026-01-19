// Vercel serverless function wrapper for Express app
const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

// Basic config
const ONEINCH_API_BASE = process.env.ONEINCH_API_BASE || 'https://api.1inch.dev';
const ONEINCH_API_KEY = process.env.ONEINCH_API_KEY || '';
const ONEINCH_CHAIN_ID = process.env.ONEINCH_CHAIN_ID || '1';
const MOCK_MODE = process.env.MOCK_MODE === 'true';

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
    const data = await callOneInch('/swap', { src, dst, amount, fromAddress, slippage, receiver, referrer });
    res.json({
      platform: 'ZainPlatform',
      message: 'Swap built successfully',
      tx: data.tx,
      mock: Boolean(data.mock)
    });
  } catch (err) {
    console.error('Swap error:', err.response?.data || err.message);
    const errorMsg = err.message || 'Failed to build swap transaction';
    const details = err.response?.data || err.message;
    if (errorMsg.includes('ONEINCH_API_KEY')) {
      return res.status(500).json({ 
        error: 'API Key Missing', 
        message: 'Please add your 1inch API key to backend/.env file',
        instructions: 'See API_KEY_SETUP.md for step-by-step guide',
        portal: 'https://portal.1inch.dev/'
      });
    }
    res.status(500).json({ error: 'Failed to build swap transaction', details });
  }
});

module.exports = app;
