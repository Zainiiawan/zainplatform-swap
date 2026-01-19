require('dotenv').config();

const express = require('express');
const axios = require('axios');
const cors = require('cors');

// Try to load encodeSwap helper (optional - only needed if custom router is enabled)
let encodeSwapCallEthers;
try {
  encodeSwapCallEthers = require('./utils/encodeSwap').encodeSwapCallEthers;
} catch (e) {
  console.warn('encodeSwap helper not available. Custom router will be disabled.');
  encodeSwapCallEthers = null;
}

const app = express();
app.use(express.json());
app.use(cors());

// Basic config
const PORT = process.env.PORT || 4001;
const ONEINCH_API_BASE = process.env.ONEINCH_API_BASE || 'https://api.1inch.dev';
const ONEINCH_API_KEY = process.env.ONEINCH_API_KEY || ''; // put your key in .env
const ONEINCH_CHAIN_ID = process.env.ONEINCH_CHAIN_ID || '1'; // 1 = Ethereum mainnet
const MOCK_MODE = process.env.MOCK_MODE === 'true'; // when true, return mock data without calling 1inch
const ZAINPLATFORM_ROUTER_ADDRESS = process.env.ZAINPLATFORM_ROUTER_ADDRESS || '';
const USE_CUSTOM_ROUTER = ZAINPLATFORM_ROUTER_ADDRESS && ZAINPLATFORM_ROUTER_ADDRESS.length > 0;

// Simple mock responses for offline/dev use
function mockResponse(path, params) {
  const now = Date.now();

  if (path === '/quote') {
    return {
      mock: true,
      platform: 'ZainPlatform (mock)',
      fromTokenAmount: params.amount || '0',
      toTokenAmount: params.amount ? String(Math.floor(Number(params.amount) * 0.99)) : '0', // assume 1% fee/impact
      estimatedGas: '150000',
      updatedAt: now
    };
  }

  if (path === '/swap') {
    // Return mock response that looks like real 1inch response
    // This allows frontend to test the flow without real API calls
    return {
      mock: true,
      platform: 'ZainPlatform (mock)',
      tx: {
        // Use 1inch router address for mock (will be replaced by ZainPlatformRouter if enabled)
        to: '0x111111125421ca6dc452d289314280a0f8842a65', // 1inch router
        data: '0x' + '12'.repeat(100), // Mock calldata (valid hex)
        value: params.amount || '0',
        gas: '250000',
        gasPrice: '20000000000' // 20 gwei
      },
      note: 'This is mock data. No real swap executed.',
      updatedAt: now
    };
  }

  if (path === '/approve/allowance') {
    return {
      mock: true,
      platform: 'ZainPlatform (mock)',
      allowance: '0', // Assume no allowance in mock mode
      updatedAt: now
    };
  }

  if (path === '/approve/transaction') {
    return {
      mock: true,
      platform: 'ZainPlatform (mock)',
      to: params.tokenAddress || '0x0000000000000000000000000000000000000000',
      data: '0x095ea7b3' + '0'.repeat(64), // approve() function signature + padding
      value: '0',
      gas: '50000',
      gasPrice: '20000000000',
      updatedAt: now
    };
  }

  return { mock: true, platform: 'ZainPlatform (mock)', updatedAt: now };
}

// Helper to call 1inch API from backend only
async function callOneInch(path, params = {}) {
  if (MOCK_MODE) {
    return mockResponse(path, params);
  }

  if (!ONEINCH_API_KEY || ONEINCH_API_KEY.trim() === '') {
    throw new Error('ONEINCH_API_KEY is not set in environment. Please get your API key from https://portal.1inch.dev/ and add it to backend/.env file. See API_KEY_SETUP.md for instructions.');
  }

  const url = `${ONEINCH_API_BASE}/swap/v6.0/${ONEINCH_CHAIN_ID}${path}`;

  const response = await axios.get(url, {
    params,
    headers: {
      Authorization: `Bearer ${ONEINCH_API_KEY}`
    }
  });

  // Log response for debugging
  if (path === '/swap') {
    console.log('[ZainPlatform][1inch Response]', {
      hasTx: !!response.data?.tx,
      txTo: response.data?.tx?.to,
      txDataLength: response.data?.tx?.data?.length
    });
  }

  return response.data;
}

// Health check
app.get('/', (req, res) => {
  res.json({ name: 'ZainPlatform Swap API', status: 'ok' });
});

// Expose minimal config to frontend (no secrets)
app.get('/api/config', (req, res) => {
  res.json({
    platform: 'ZainPlatform',
    chainId: Number(ONEINCH_CHAIN_ID),
    mock: MOCK_MODE
  });
});

// Allowance check (ERC20 only)
app.get('/api/allowance', async (req, res) => {
  try {
    const { tokenAddress, walletAddress } = req.query;
    if (!tokenAddress || !walletAddress) {
      return res.status(400).json({ error: 'tokenAddress, walletAddress are required' });
    }

    const data = await callOneInch('/approve/allowance', {
      tokenAddress,
      walletAddress
    });

    res.json({
      platform: 'ZainPlatform',
      ...data
    });
  } catch (err) {
    console.error('Allowance error:', err.response?.data || err.message);
    res.status(500).json({ error: 'Failed to fetch allowance', details: err.response?.data || err.message });
  }
});

// Build approve transaction for ERC20
app.get('/api/approve-tx', async (req, res) => {
  try {
    const { tokenAddress, amount } = req.query;
    if (!tokenAddress) {
      return res.status(400).json({ error: 'tokenAddress is required' });
    }

    const data = await callOneInch('/approve/transaction', {
      tokenAddress,
      amount
    });

    res.json({
      platform: 'ZainPlatform',
      tx: data.tx || data, // Handle both structures
      mock: Boolean(data.mock)
    });
  } catch (err) {
    console.error('ApproveTx error:', err.response?.data || err.message);
    res.status(500).json({ error: 'Failed to build approve transaction', details: err.response?.data || err.message });
  }
});

// Get quote for a swap (no branding from 1inch exposed)
app.get('/api/quote', async (req, res) => {
  try {
    const { src, dst, amount, fromAddress, slippage } = req.query;

    if (!src || !dst || !amount) {
      return res.status(400).json({ error: 'src, dst, amount are required' });
    }

    const data = await callOneInch('/quote', {
      src,
      dst,
      amount,
      fromAddress,
      slippage
    });

    // You can sanitize/rename fields here if you want to further hide 1inch structure
    res.json({
      platform: 'ZainPlatform',
      ...data
    });
  } catch (err) {
    console.error('Quote error:', err.response?.data || err.message);
    const errorMsg = err.message || 'Failed to fetch quote';
    const details = err.response?.data || err.message;
    
    // Helpful error message if API key is missing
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

// Build swap transaction data (backend talks to 1inch, frontend never does)
app.post('/api/swap', async (req, res) => {
  try {
    const {
      src,
      dst,
      amount,
      fromAddress,
      slippage,
      receiver,
      referrer
    } = req.body;

    if (!src || !dst || !amount || !fromAddress) {
      return res.status(400).json({ error: 'src, dst, amount, fromAddress are required' });
    }

    console.log('[ZainPlatform][SWAP] request', {
      src,
      dst,
      amount,
      fromAddress,
      slippage: slippage ?? null,
      receiver: receiver ?? null,
      referrer: referrer ?? null,
      mock: MOCK_MODE
    });

    // 1inch API requires slippage or minReturn - default to 1% if not provided
    const slippageValue = slippage || '1'; // Default 1% slippage
    
    const data = await callOneInch('/swap', {
      src,
      dst,
      amount,
      fromAddress,
      slippage: slippageValue,
      receiver,
      referrer
    });

    // Validate response
    if (!data || !data.tx) {
      console.error('[ZainPlatform][SWAP] Invalid 1inch response:', JSON.stringify(data, null, 2));
      throw new Error('Invalid response from 1inch API: missing tx object. Response: ' + JSON.stringify(data));
    }

    // Ensure tx object has required fields
    if (!data.tx.to || !data.tx.data) {
      console.error('[ZainPlatform][SWAP] Incomplete tx object:', JSON.stringify(data.tx, null, 2));
      throw new Error('Incomplete transaction object from 1inch API');
    }

    // If custom router is enabled, wrap the swap call
    let finalTx = data.tx;
    if (USE_CUSTOM_ROUTER && !data.mock && encodeSwapCallEthers && data.tx.data) {
      try {
        // Encode 1inch calldata into ZainPlatformRouter.swap() call
        const encodedData = encodeSwapCallEthers(data.tx.data);
        
        finalTx = {
          ...data.tx,
          to: ZAINPLATFORM_ROUTER_ADDRESS,  // Use our router instead of 1inch
          data: encodedData  // Wrapped swap() call
        };
        
        console.log('[ZainPlatform][SWAP] Using custom router:', ZAINPLATFORM_ROUTER_ADDRESS);
      } catch (e) {
        console.error('[ZainPlatform][SWAP] Failed to encode swap call:', e.message, e.stack);
        // Fallback to 1inch router if encoding fails
        finalTx = data.tx;
      }
    } else {
      console.log('[ZainPlatform][SWAP] Using 1inch router directly');
    }

    // data.tx contains transaction object (to, data, value, gas, etc.)
    // You can choose:
    //  - return tx to frontend and have wallet send it
    //  - OR send from backend if you manage a server-side wallet (be very careful)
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
    
    // Helpful error message if API key is missing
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

// Export for Vercel serverless
module.exports = app;

// Only listen if running locally (not on Vercel)
if (require.main === module) {
  const PORT = process.env.PORT || 4001;
  app.listen(PORT, () => {
    console.log(`ZainPlatform backend listening on port ${PORT}`);
  });
}

