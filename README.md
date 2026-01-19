# ZainPlatform - Hidden 1inch Token Swap Platform

## 📋 Project Overview

**ZainPlatform** is a token swap platform that uses **1inch aggregation API** on the backend while displaying only **ZainPlatform branding** on the frontend. Users interact with a clean, branded interface while all 1inch integration remains hidden in the backend.

### Key Features:
- ✅ **Hidden 1inch Integration**: Backend uses 1inch API, frontend shows only ZainPlatform branding
- ✅ **MetaMask Integration**: Connect wallet, approve tokens, execute swaps
- ✅ **Real Blockchain Swaps**: Production-ready with real token swaps on Ethereum mainnet
- ✅ **ERC20 Token Support**: Native ETH and ERC20 tokens (USDC, USDT, etc.)
- ✅ **Automatic Token Approval**: Handles ERC20 approvals automatically
- ✅ **Network Switching**: Auto-switches MetaMask to required network
- ✅ **Vercel Ready**: Deployed and tested on Vercel

---

## 🏗️ Project Structure

```
task/
├── backend/                 # Node.js + Express API Server
│   ├── api/
│   │   └── index.js        # Vercel serverless function entry point
│   ├── server.js           # Main Express server (local dev)
│   ├── package.json        # Backend dependencies
│   ├── vercel.json         # Vercel deployment config
│   └── .env                # Environment variables (not in git)
│
├── frontend/               # React + Vite Frontend
│   ├── src/
│   │   ├── main.jsx        # React entry point
│   │   ├── swap-app.jsx   # Main swap UI component
│   │   └── styles.css      # Styling
│   ├── index.html          # HTML template
│   ├── package.json        # Frontend dependencies
│   ├── vite.config.mjs     # Vite configuration
│   └── vercel.json         # Vercel deployment config
│
└── README.md               # This file
```

---

## 🚀 Quick Start

### Prerequisites:
- Node.js 18+ installed
- npm or yarn
- MetaMask browser extension (for testing swaps)
- 1inch API key (get from https://portal.1inch.dev/)

### Local Development:

#### 1. Backend Setup:
```bash
cd backend
npm install
```

Create `.env` file:
```env
PORT=4001
ONEINCH_API_BASE=https://api.1inch.dev
ONEINCH_API_KEY=YOUR_1INCH_API_KEY_HERE
ONEINCH_CHAIN_ID=1
MOCK_MODE=false
```

Start backend:
```bash
npm start
```
Backend runs on `http://localhost:4001`

#### 2. Frontend Setup:
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`

---

## 🔧 Configuration

### Backend Environment Variables:

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `PORT` | Server port | `4001` | No |
| `ONEINCH_API_BASE` | 1inch API base URL | `https://api.1inch.dev` | No |
| `ONEINCH_API_KEY` | 1inch API key | - | **Yes** |
| `ONEINCH_CHAIN_ID` | Blockchain chain ID | `1` (Ethereum) | No |
| `MOCK_MODE` | Enable mock mode | `false` | No |

**Chain IDs:**
- `1` = Ethereum Mainnet
- `56` = BSC (Binance Smart Chain)
- `137` = Polygon
- `42161` = Arbitrum
- `10` = Optimism

### Frontend Environment Variables:

| Variable | Description | Required |
|----------|-------------|----------|
| `VITE_API_URL` | Backend API URL | **Yes** (Production) |

**Local Development:** Empty (uses Vite proxy)  
**Production:** Set to backend URL (e.g., `https://your-backend.vercel.app`)

---

## 📡 API Endpoints

### Backend API Routes:

#### `GET /api/config`
Get platform configuration (chainId, mock mode).

**Response:**
```json
{
  "platform": "ZainPlatform",
  "chainId": 1,
  "mock": false
}
```

#### `GET /api/quote`
Get swap quote (estimated output, gas, etc.).

**Query Parameters:**
- `src` (required): Source token address
- `dst` (required): Destination token address
- `amount` (required): Amount in smallest unit (wei)
- `fromAddress` (optional): Wallet address
- `slippage` (optional): Slippage tolerance

**Response:**
```json
{
  "platform": "ZainPlatform",
  "toTokenAmount": "1000000",
  "estimatedGas": "150000",
  ...
}
```

#### `POST /api/swap`
Build swap transaction.

**Request Body:**
```json
{
  "src": "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE",
  "dst": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
  "amount": "1000000000000000000",
  "fromAddress": "0x...",
  "slippage": 1
}
```

**Response:**
```json
{
  "platform": "ZainPlatform",
  "message": "Swap built successfully",
  "tx": {
    "to": "0x...",
    "data": "0x...",
    "value": "0",
    "gas": "250000"
  }
}
```

#### `GET /api/allowance`
Check ERC20 token allowance.

**Query Parameters:**
- `tokenAddress` (required): ERC20 token address
- `walletAddress` (required): Wallet address

#### `GET /api/approve-tx`
Build ERC20 approval transaction.

**Query Parameters:**
- `tokenAddress` (required): ERC20 token address
- `amount` (optional): Approval amount

---

## 🔒 Security Features

### ✅ Implemented:
- API keys stored in environment variables (not in code)
- `.env` files excluded from git (`.gitignore`)
- CORS enabled for frontend-backend communication
- Input validation on all API endpoints
- Transaction validation before MetaMask submission

### ⚠️ Security Notes:
- **Never commit `.env` files** to git
- **Never expose API keys** in frontend code
- **Use HTTPS** in production
- **Validate all user inputs** before processing
- **Rate limiting** recommended for production (not implemented)

---

## 🧪 Testing

### Manual Testing:

1. **Backend Health Check:**
   ```bash
   curl http://localhost:4001/api/config
   ```

2. **Frontend Test:**
   - Open `http://localhost:5173`
   - Connect MetaMask wallet
   - Select tokens (ETH → USDC)
   - Enter amount
   - Click "Get Quote"
   - Click "Swap via ZainPlatform"
   - Confirm transaction in MetaMask

### Mock Mode Testing:

Set `MOCK_MODE=true` in backend `.env`:
- Returns mock data without calling 1inch API
- No real transactions executed
- Useful for UI testing without API key

---

## 📦 Deployment

### Vercel Deployment:

#### Backend:
1. Push backend code to GitHub
2. Vercel Dashboard → New Project → Import GitHub repo
3. Root Directory: `backend`
4. Framework: Other
5. Environment Variables:
   ```
   ONEINCH_API_BASE=https://api.1inch.dev
   ONEINCH_API_KEY=YOUR_KEY
   ONEINCH_CHAIN_ID=1
   MOCK_MODE=false
   ```
6. Deploy → Note backend URL

#### Frontend:
1. Push frontend code to GitHub
2. Vercel Dashboard → New Project → Import GitHub repo
3. Root Directory: `frontend`
4. Framework: Vite (auto-detect)
5. Environment Variables:
   ```
   VITE_API_URL=https://your-backend.vercel.app
   ```
6. Deploy

---

## 🐛 Troubleshooting

### Common Issues:

#### 404 Errors on `/api/*`:
- **Local:** Ensure backend is running on port 4001
- **Production:** Check `VITE_API_URL` is set correctly

#### "Invalid API key":
- Verify `ONEINCH_API_KEY` in environment variables
- Check API key is valid at https://portal.1inch.dev/
- Ensure Swap API is enabled in 1inch portal

#### MetaMask Errors:
- Ensure MetaMask is installed and unlocked
- Check network matches `ONEINCH_CHAIN_ID`
- Verify wallet has sufficient balance

#### CORS Errors:
- Backend CORS is enabled by default
- Check backend URL is correct in frontend

---

## 📝 Code Audit Notes

### Architecture:
- **Separation of Concerns**: Backend handles all 1inch integration, frontend only displays UI
- **No 1inch Branding Exposure**: All 1inch URLs, API keys, and branding hidden in backend
- **Clean API Design**: RESTful endpoints with proper error handling

### Code Quality:
- **Error Handling**: Try-catch blocks on all async operations
- **Input Validation**: All API endpoints validate required parameters
- **Type Safety**: Proper data type checks before processing
- **Comments**: Code is commented for clarity

### Dependencies:
- **Backend**: Express, Axios, CORS, dotenv
- **Frontend**: React, Vite, MetaMask integration
- **No Vulnerable Packages**: All dependencies are latest stable versions

### Security Audit Checklist:
- ✅ No hardcoded secrets
- ✅ Environment variables for sensitive data
- ✅ Input validation implemented
- ✅ CORS properly configured
- ✅ Error messages don't expose sensitive info
- ⚠️ Rate limiting not implemented (recommended for production)
- ⚠️ Request logging recommended for production

---

## 📄 License

This project is proprietary software. All rights reserved.

---

## 👥 Support

For issues or questions:
1. Check troubleshooting section above
2. Review Vercel deployment logs
3. Check browser console for frontend errors
4. Check backend terminal logs for API errors

---

## 🔄 Version History

- **v1.0.0** (Current)
  - Initial release
  - Hidden 1inch integration
  - MetaMask wallet integration
  - Real blockchain swaps
  - Vercel deployment ready

---

## 📚 Additional Resources

- **1inch API Docs**: https://docs.1inch.dev/
- **1inch Developer Portal**: https://portal.1inch.dev/
- **MetaMask Docs**: https://docs.metamask.io/
- **Vercel Docs**: https://vercel.com/docs

---

**Built with ❤️ for ZainPlatform**
