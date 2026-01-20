// const express = require('express');
// const axios = require('axios');
// const cors = require('cors');

// let encodeSwapCallEthers;
// try {
//   encodeSwapCallEthers = require('../utils/encodeSwap').encodeSwapCallEthers;
// } catch (e) {
//   encodeSwapCallEthers = null;
// }

// const app = express();
// app.use(express.json());
// app.use(cors());

// const ONEINCH_API_BASE = process.env.ONEINCH_API_BASE || 'https://api.1inch.dev';
// const ONEINCH_API_KEY = process.env.ONEINCH_API_KEY || '';
// const ONEINCH_CHAIN_ID = process.env.ONEINCH_CHAIN_ID || '1';
// const MOCK_MODE = process.env.MOCK_MODE === 'true';
// const ZAINPLATFORM_ROUTER_ADDRESS = process.env.ZAINPLATFORM_ROUTER_ADDRESS || '';
// const USE_CUSTOM_ROUTER = ZAINPLATFORM_ROUTER_ADDRESS && ZAINPLATFORM_ROUTER_ADDRESS.length > 0;

// function mockResponse(path, params) {
//   const now = Date.now();
//   if (path === '/quote') {
//     return {
//       mock: true,
//       fromTokenAmount: params.amount || '0',
//       toTokenAmount: params.amount ? String(Math.floor(Number(params.amount) * 0.99)) : '0',
//       estimatedGas: '150000',
//       updatedAt: now
//     };
//   }
//   if (path === '/swap') {
//     return {
//       mock: true,
//       tx: {
//         to: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
//         data: '0x' + '0'.repeat(64),
//         value: '0',
//         gas: '250000',
//         gasPrice: '20000000000'
//       },
//       updatedAt: now
//     };
//   }
//   if (path === '/approve/allowance') {
//     return {
//       mock: true,
//       allowance: '0',
//       updatedAt: now
//     };
//   }
//   if (path === '/approve/transaction') {
//     return {
//       mock: true,
//       tx: {
//         to: params.tokenAddress || '0x0000000000000000000000000000000000000000',
//         data: '0x095ea7b3' + '0'.repeat(64),
//         value: '0',
//         gas: '50000',
//         gasPrice: '20000000000'
//       },
//       updatedAt: now
//     };
//   }
//   return { mock: true, updatedAt: now };
// }

// async function callOneInch(path, params = {}) {
//   if (MOCK_MODE) {
//     return mockResponse(path, params);
//   }
//   if (!ONEINCH_API_KEY || ONEINCH_API_KEY.trim() === '') {
//     throw new Error('ONEINCH_API_KEY is not set in environment');
//   }
//   const url = `${ONEINCH_API_BASE}/swap/v6.0/${ONEINCH_CHAIN_ID}${path}`;
//   try {
//     const response = await axios.get(url, {
//       params,
//       headers: {
//         Authorization: `Bearer ${ONEINCH_API_KEY}`
//       }
//     });
//     return response.data;
//   } catch (error) {
//     if (error.response) {
//       console.error('1inch API error:', {
//         path,
//         status: error.response.status,
//         description: error.response.data?.description
//       });
//     }
//     throw error;
//   }
// }

// app.get('/', (req, res) => {
//   res.json({ status: 'ok' });
// });

// app.get('/api/config', (req, res) => {
//   res.json({
//     chainId: Number(ONEINCH_CHAIN_ID),
//     mock: MOCK_MODE
//   });
// });

// app.get('/api/allowance', async (req, res) => {
//   try {
//     const { tokenAddress, walletAddress } = req.query;
//     if (!tokenAddress || !walletAddress) {
//       return res.status(400).json({ error: 'tokenAddress, walletAddress are required' });
//     }
//     const data = await callOneInch('/approve/allowance', { tokenAddress, walletAddress });
//     res.json(data);
//   } catch (err) {
//     console.error('Allowance error:', err.response?.data || err.message);
//     res.status(500).json({ error: 'Failed to fetch allowance', details: err.response?.data || err.message });
//   }
// });

// app.get('/api/approve-tx', async (req, res) => {
//   try {
//     const { tokenAddress, amount } = req.query;
//     if (!tokenAddress) {
//       return res.status(400).json({ error: 'tokenAddress is required' });
//     }
//     const data = await callOneInch('/approve/transaction', { tokenAddress, amount });
//     res.json({
//       tx: data.tx || data,
//       mock: Boolean(data.mock)
//     });
//   } catch (err) {
//     console.error('ApproveTx error:', err.response?.data || err.message);
//     res.status(500).json({ error: 'Failed to build approve transaction', details: err.response?.data || err.message });
//   }
// });

// app.get('/api/quote', async (req, res) => {
//   try {
//     const { src, dst, amount, fromAddress, slippage } = req.query;
//     if (!src || !dst || !amount) {
//       return res.status(400).json({ error: 'src, dst, amount are required' });
//     }
//     const data = await callOneInch('/quote', { src, dst, amount, fromAddress, slippage });
//     res.json(data);
//   } catch (err) {
//     console.error('Quote error:', err.response?.data || err.message);
//     res.status(500).json({ error: 'Failed to fetch quote', details: err.response?.data || err.message });
//   }
// });

// app.post('/api/swap', async (req, res) => {
//   try {
//     const { src, dst, amount, fromAddress, slippage, receiver, referrer } = req.body;
//     if (!src || !dst || !amount || !fromAddress) {
//       return res.status(400).json({ error: 'src, dst, amount, fromAddress are required' });
//     }
    
//     const slippageValue = slippage || '1';
    
//     try {
//       await callOneInch('/quote', {
//         src,
//         dst,
//         amount,
//         fromAddress,
//         slippage: slippageValue
//       });
//     } catch (quoteErr) {
//       const quoteErrorData = quoteErr.response?.data || {};
//       const quoteErrorDescription = quoteErrorData.description || quoteErr.message;
      
//       if (quoteErr.response?.status === 400) {
//         if (quoteErrorDescription.includes('Not enough') || quoteErrorDescription.includes('balance')) {
//           return res.status(400).json({
//             error: 'Insufficient Balance',
//             message: quoteErrorDescription,
//             details: quoteErrorData
//           });
//         }
        
//         return res.status(400).json({
//           error: 'Swap Request Invalid',
//           message: quoteErrorDescription,
//           details: quoteErrorData
//         });
//       }
      
//       throw quoteErr;
//     }
    
//     const data = await callOneInch('/swap', { src, dst, amount, fromAddress, slippage: slippageValue, receiver, referrer });
    
//     if (!data || !data.tx) {
//       throw new Error('Invalid response from 1inch API: missing tx object');
//     }
    
//     let finalTx = data.tx;
//     if (USE_CUSTOM_ROUTER && encodeSwapCallEthers && data.tx.data) {
//       try {
//         const encodedData = encodeSwapCallEthers(data.tx.data);
//         finalTx = {
//           ...data.tx,
//           to: ZAINPLATFORM_ROUTER_ADDRESS,
//           data: encodedData
//         };
//       } catch (e) {
//         console.error('Failed to encode swap call:', e.message);
//         finalTx = data.tx;
//       }
//     }
    
//     if (!finalTx.to || !finalTx.data) {
//       throw new Error('Invalid final transaction object: missing to or data');
//     }
    
//     res.json({
//       tx: finalTx,
//       mock: Boolean(data.mock)
//     });
//   } catch (err) {
//     const errorData = err.response?.data || {};
//     const errorDescription = errorData.description || err.message;
    
//     if (err.response?.status === 400) {
//       if (errorDescription.includes('Not enough') || errorDescription.includes('balance')) {
//         return res.status(400).json({
//           error: 'Insufficient Balance',
//           message: errorDescription,
//           details: errorData
//         });
//       }
      
//       return res.status(400).json({
//         error: 'Swap Request Invalid',
//         message: errorDescription,
//         details: errorData
//       });
//     }
    
//     res.status(500).json({ 
//       error: 'Failed to build swap transaction', 
//       message: errorDescription || err.message,
//       details: errorData
//     });
//   }
// });

// module.exports = app;
const express = require('express');
const axios = require('axios');
const cors = require('cors');

let encodeSwapCallEthers;
try {
  encodeSwapCallEthers = require('../utils/encodeSwap').encodeSwapCallEthers;
} catch (e) {
  encodeSwapCallEthers = null;
}

const app = express();
app.use(express.json());

// CORS: allow frontend origins (Vercel + local dev)
const allowedOrigins = [
  'https://swapfrontend-gamma.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false
  })
);

// Ensure preflight for any route is handled
app.options('*', cors());

const ONEINCH_API_BASE = process.env.ONEINCH_API_BASE || 'https://api.1inch.dev';
const ONEINCH_API_KEY = process.env.ONEINCH_API_KEY || '';
const ONEINCH_CHAIN_ID = process.env.ONEINCH_CHAIN_ID || '1';
const MOCK_MODE = process.env.MOCK_MODE === 'true';
const ZAINPLATFORM_ROUTER_ADDRESS = process.env.ZAINPLATFORM_ROUTER_ADDRESS || '';
const USE_CUSTOM_ROUTER = ZAINPLATFORM_ROUTER_ADDRESS && ZAINPLATFORM_ROUTER_ADDRESS.length > 0;

// ------------------- Mock helper -------------------
function mockResponse(path, params) {
  const now = Date.now();
  if (path === '/quote') {
    return { mock: true, fromTokenAmount: params.amount || '0', toTokenAmount: params.amount ? String(Math.floor(Number(params.amount) * 0.99)) : '0', estimatedGas: '150000', updatedAt: now };
  }
  if (path === '/swap') {
    return { mock: true, tx: { to: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D', data: '0x' + '0'.repeat(64), value: '0', gas: '250000', gasPrice: '20000000000' }, updatedAt: now };
  }
  if (path === '/approve/allowance') {
    return { mock: true, allowance: '0', updatedAt: now };
  }
  if (path === '/approve/transaction') {
    return { mock: true, tx: { to: params.tokenAddress || '0x0000000000000000000000000000000000000000', data: '0x095ea7b3' + '0'.repeat(64), value: '0', gas: '50000', gasPrice: '20000000000' }, updatedAt: now };
  }
  return { mock: true, updatedAt: now };
}

// ------------------- 1inch API call -------------------
async function callOneInch(path, params = {}) {
  if (MOCK_MODE) return mockResponse(path, params);
  if (!ONEINCH_API_KEY || ONEINCH_API_KEY.trim() === '') throw new Error('ONEINCH_API_KEY is not set in environment');

  const url = `${ONEINCH_API_BASE}/swap/v6.0/${ONEINCH_CHAIN_ID}${path}`;
  try {
    const response = await axios.get(url, { params, headers: { Authorization: `Bearer ${ONEINCH_API_KEY}` } });
    return response.data;
  } catch (error) {
    if (error.response) console.error('1inch API error:', { path, status: error.response.status, description: error.response.data?.description });
    throw error;
  }
}

// ------------------- Test route for frontend -------------------
app.get('/api/card', (req, res) => {
  res.json({
    title: "Live Card",
    description: "This is a test live card from backend!",
    timestamp: new Date()
  });
});

// ------------------- Health & Config -------------------
app.get('/', (req, res) => res.json({ status: 'ok' }));
app.get('/api/config', (req, res) => res.json({ chainId: Number(ONEINCH_CHAIN_ID), mock: MOCK_MODE }));

// ------------------- Allowance -------------------
app.get('/api/allowance', async (req, res) => {
  try {
    const { tokenAddress, walletAddress } = req.query;
    if (!tokenAddress || !walletAddress) return res.status(400).json({ error: 'tokenAddress, walletAddress are required' });
    const data = await callOneInch('/approve/allowance', { tokenAddress, walletAddress });
    res.json(data);
  } catch (err) {
    console.error('Allowance error:', err.response?.data || err.message);
    res.status(500).json({ error: 'Failed to fetch allowance', details: err.response?.data || err.message });
  }
});

// ------------------- Approve TX -------------------
app.get('/api/approve-tx', async (req, res) => {
  try {
    const { tokenAddress, amount } = req.query;
    if (!tokenAddress) return res.status(400).json({ error: 'tokenAddress is required' });
    const data = await callOneInch('/approve/transaction', { tokenAddress, amount });
    res.json({ tx: data.tx || data, mock: Boolean(data.mock) });
  } catch (err) {
    console.error('ApproveTx error:', err.response?.data || err.message);
    res.status(500).json({ error: 'Failed to build approve transaction', details: err.response?.data || err.message });
  }
});

// ------------------- Quote -------------------
app.get('/api/quote', async (req, res) => {
  try {
    const { src, dst, amount, fromAddress, slippage } = req.query;
    if (!src || !dst || !amount) return res.status(400).json({ error: 'src, dst, amount are required' });
    const data = await callOneInch('/quote', { src, dst, amount, fromAddress, slippage });
    res.json(data);
  } catch (err) {
    console.error('Quote error:', err.response?.data || err.message);
    res.status(500).json({ error: 'Failed to fetch quote', details: err.response?.data || err.message });
  }
});

// ------------------- Swap -------------------
app.post('/api/swap', async (req, res) => {
  try {
    const { src, dst, amount, fromAddress, slippage, receiver, referrer } = req.body;
    if (!src || !dst || !amount || !fromAddress) return res.status(400).json({ error: 'src, dst, amount, fromAddress are required' });

    const slippageValue = slippage || '1';

    // Validate quote first
    try {
      await callOneInch('/quote', { src, dst, amount, fromAddress, slippage: slippageValue });
    } catch (quoteErr) {
      const desc = quoteErr.response?.data?.description || quoteErr.message;
      if (quoteErr.response?.status === 400 && (desc.includes('Not enough') || desc.includes('balance'))) {
        return res.status(400).json({ error: 'Insufficient Balance', message: desc, details: quoteErr.response?.data });
      }
      return res.status(400).json({ error: 'Swap Request Invalid', message: desc, details: quoteErr.response?.data });
    }

    const data = await callOneInch('/swap', { src, dst, amount, fromAddress, slippage: slippageValue, receiver, referrer });

    if (!data || !data.tx) throw new Error('Invalid response from 1inch API: missing tx object');

    let finalTx = data.tx;
    if (USE_CUSTOM_ROUTER && encodeSwapCallEthers && data.tx.data) {
      try {
        const encodedData = encodeSwapCallEthers(data.tx.data);
        finalTx = { ...data.tx, to: ZAINPLATFORM_ROUTER_ADDRESS, data: encodedData };
      } catch (e) {
        console.error('Failed to encode swap call:', e.message);
        finalTx = data.tx;
      }
    }

    if (!finalTx.to || !finalTx.data) throw new Error('Invalid final transaction object: missing to or data');

    res.json({ tx: finalTx, mock: Boolean(data.mock) });
  } catch (err) {
    const errorData = err.response?.data || {};
    const desc = errorData.description || err.message;
    if (err.response?.status === 400 && (desc.includes('Not enough') || desc.includes('balance'))) {
      return res.status(400).json({ error: 'Insufficient Balance', message: desc, details: errorData });
    }
    res.status(500).json({ error: 'Failed to build swap transaction', message: desc || err.message, details: errorData });
  }
});

// ------------------- Export app for Vercel -------------------
module.exports = app;
