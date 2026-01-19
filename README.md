# ZainPlatform - Token Swap Platform

A production-ready token swap platform that uses 1inch Aggregation Protocol under the hood while maintaining complete ZainPlatform branding. Users interact only with ZainPlatform - 1inch is completely hidden from the frontend and user experience.

## 🎯 Features

- ✅ **Custom Branding**: Complete ZainPlatform branding - no 1inch logos or names visible
- ✅ **MetaMask Integration**: Seamless wallet connection and transaction signing
- ✅ **Custom Router Contract**: `ZainPlatformRouter` hides 1inch from MetaMask approvals
- ✅ **Real-time Quotes**: Get live swap quotes from 1inch API
- ✅ **ERC20 Token Support**: Swap any ERC20 token on Ethereum mainnet
- ✅ **Error Handling**: User-friendly error messages and popups
- ✅ **Production Ready**: Real transactions with proper error handling

## 🏗️ Architecture

```
┌─────────────┐         ┌──────────────┐         ┌─────────────┐
│   Frontend  │────────▶│   Backend    │────────▶│  1inch API  │
│  (React)    │         │  (Express)   │         │             │
└─────────────┘         └──────────────┘         └─────────────┘
       │                        │
       │                        │
       ▼                        ▼
┌─────────────┐         ┌──────────────┐
│  MetaMask   │         │ZainPlatform  │
│   Wallet    │         │   Router     │
└─────────────┘         │  Contract    │
                        └──────────────┘
                                │
                                ▼
                        ┌──────────────┐
                        │  1inch       │
                        │  Router      │
                        └──────────────┘
```

### Flow

1. **User connects wallet** → MetaMask integration
2. **User selects tokens** → Frontend shows ZainPlatform UI
3. **Frontend requests quote** → Backend calls 1inch API
4. **User approves tokens** → Approves `ZainPlatformRouter` (not 1inch)
5. **User executes swap** → Transaction goes to `ZainPlatformRouter`
6. **Router forwards** → Internally calls 1inch router
7. **Swap completes** → User sees success popup

## 📁 Project Structure

```
task/
├── backend/                 # Node.js/Express backend
│   ├── server.js           # Main Express server
│   ├── api/
│   │   └── index.js        # Vercel serverless wrapper
│   ├── utils/
│   │   └── encodeSwap.js   # Router swap encoding utility
│   ├── package.json
│   └── .env                # Environment variables
│
├── frontend/                # React/Vite frontend
│   ├── src/
│   │   └── swap-app.jsx    # Main swap component
│   ├── vite.config.mjs     # Vite configuration
│   ├── package.json
│   └── .env.local          # Environment variables
│
├── contracts/              # Smart contracts
│   └── ZainPlatformRouter.sol  # Custom router contract
│
└── README.md               # This file
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm
- MetaMask browser extension
- 1inch API key ([Get one here](https://portal.1inch.dev/))
- Ethereum mainnet wallet with test ETH/tokens

### Installation

#### 1. Clone Repository

```bash
git clone <repository-url>
cd task
```

#### 2. Backend Setup

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
PORT=4001
ONEINCH_API_BASE=https://api.1inch.dev
ONEINCH_API_KEY=your_1inch_api_key_here
ONEINCH_CHAIN_ID=1
MOCK_MODE=false
ZAINPLATFORM_ROUTER_ADDRESS=  # Leave empty until contract deployed
```

#### 3. Frontend Setup

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
VITE_API_URL=http://localhost:4001
VITE_ROUTER_ADDRESS=  # Leave empty until contract deployed
```

### Running Locally

#### Start Backend

```bash
cd backend
npm start
```

Backend will run on `http://localhost:4001`

#### Start Frontend

```bash
cd frontend
npm run dev
```

Frontend will run on `http://localhost:5173`

## 🔧 Configuration

### Backend Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `PORT` | Backend server port | No | `4001` |
| `ONEINCH_API_BASE` | 1inch API base URL | No | `https://api.1inch.dev` |
| `ONEINCH_API_KEY` | Your 1inch API key | **Yes** | - |
| `ONEINCH_CHAIN_ID` | Blockchain chain ID | No | `1` (Ethereum) |
| `MOCK_MODE` | Enable mock mode for testing | No | `false` |
| `ZAINPLATFORM_ROUTER_ADDRESS` | Deployed router contract address | No* | - |

*Required for custom router functionality

### Frontend Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `VITE_API_URL` | Backend API URL | **Yes** | - |
| `VITE_ROUTER_ADDRESS` | Deployed router contract address | No* | - |

*Required for custom router functionality

## 📡 API Endpoints

### Backend API

All endpoints are prefixed with `/api`

#### `GET /api/config`
Get platform configuration.

**Response:**
```json
{
  "platform": "ZainPlatform",
  "chainId": 1,
  "mock": false,
  "zainPlatformRouterAddress": "0x..."
}
```

#### `GET /api/quote`
Get swap quote.

**Query Parameters:**
- `src` - Source token address
- `dst` - Destination token address
- `amount` - Amount to swap (in wei)
- `fromAddress` - User wallet address
- `slippage` - Slippage tolerance (optional, default: 1%)

**Response:**
```json
{
  "platform": "ZainPlatform",
  "fromTokenAmount": "1000000000000000000",
  "toTokenAmount": "3500000000",
  "estimatedGas": "150000"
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
  "slippage": "1"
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
    "gas": "250000",
    "gasPrice": "20000000000"
  },
  "router": "ZainPlatformRouter"
}
```

#### `GET /api/allowance`
Check token allowance.

**Query Parameters:**
- `tokenAddress` - Token contract address
- `walletAddress` - User wallet address

**Response:**
```json
{
  "allowance": "1000000000000000000"
}
```

#### `GET /api/approve-tx`
Build approval transaction.

**Query Parameters:**
- `tokenAddress` - Token contract address
- `amount` - Amount to approve (in wei)
- `spender` - Spender address (optional, defaults to router)

**Response:**
```json
{
  "tx": {
    "to": "0x...",
    "data": "0x...",
    "value": "0",
    "gas": "50000"
  }
}
```

## 🔐 Smart Contract

### ZainPlatformRouter

A custom router contract that forwards swap calls to 1inch Aggregation Router while maintaining ZainPlatform branding.

**Key Features:**
- Users approve `ZainPlatformRouter` (not 1inch)
- MetaMask shows "ZainPlatform" as spender
- Contract forwards swaps to 1inch internally
- Owner controls for emergency stops
- Pause functionality

**Contract Address:**
- Ethereum Mainnet: `[Deploy to get address]`

**Deployment:**
```bash
# Using Hardhat/Foundry/Remix
# Deploy ZainPlatformRouter.sol to mainnet
# No constructor parameters needed
```

**After Deployment:**
1. Verify contract on Etherscan
2. Add address to backend `.env`: `ZAINPLATFORM_ROUTER_ADDRESS=0x...`
3. Add address to frontend `.env.local`: `VITE_ROUTER_ADDRESS=0x...`
4. Restart backend and frontend

## 🚢 Deployment

### Backend (Vercel)

1. **Install Vercel CLI:**
   ```bash
   npm i -g vercel
   ```

2. **Deploy:**
   ```bash
   cd backend
   vercel
   ```

3. **Set Environment Variables in Vercel Dashboard:**
   - `ONEINCH_API_KEY`
   - `ONEINCH_CHAIN_ID`
   - `ZAINPLATFORM_ROUTER_ADDRESS` (after contract deployment)

### Frontend (Vercel)

1. **Deploy:**
   ```bash
   cd frontend
   vercel
   ```

2. **Set Environment Variables in Vercel Dashboard:**
   - `VITE_API_URL` - Your backend Vercel URL
   - `VITE_ROUTER_ADDRESS` - Deployed router contract address

## 💻 Usage

### For Users

1. **Connect Wallet:**
   - Click "Connect Wallet" button
   - Approve MetaMask connection
   - Ensure you're on Ethereum Mainnet

2. **Select Tokens:**
   - Choose source token (e.g., ETH)
   - Choose destination token (e.g., USDC)
   - Enter amount

3. **Get Quote:**
   - Quote is fetched automatically
   - Review estimated output and gas

4. **Approve (if ERC20):**
   - If swapping ERC20 token, approve first
   - MetaMask will show "ZainPlatform" as spender
   - Confirm approval transaction

5. **Execute Swap:**
   - Click "Swap" button
   - Review transaction in MetaMask
   - Confirm transaction
   - Wait for confirmation

6. **Success:**
   - See success popup
   - Check transaction on Etherscan

### For Developers

#### Adding New Tokens

Edit `frontend/src/swap-app.jsx`:

```javascript
const DEFAULT_TOKENS = [
  { symbol: 'ETH', address: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE' },
  { symbol: 'USDC', address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48' },
  { symbol: 'USDT', address: '0xdAC17F958D2ee523a2206206994597C13D831ec7' },
  // Add your token here
  { symbol: 'YOUR_TOKEN', address: '0x...' }
];
```

#### Customizing UI

- Edit `frontend/src/swap-app.jsx` for UI changes
- All branding is "ZainPlatform" - no 1inch references

#### Testing

**Mock Mode:**
Set `MOCK_MODE=true` in backend `.env` to test without real API calls.

**Test Tokens:**
Use testnet tokens or small amounts on mainnet for testing.

## 🐛 Troubleshooting

### Common Issues

#### 1. "Failed to load resource: 404"
**Solution:** Ensure backend is running on correct port and frontend `VITE_API_URL` is set correctly.

#### 2. "Invalid API key"
**Solution:** Check `ONEINCH_API_KEY` in backend `.env` file.

#### 3. "Not enough balance"
**Solution:** Ensure wallet has sufficient balance for swap + gas fees.

#### 4. "MetaMask shows 1inch instead of ZainPlatform"
**Solution:** 
- Deploy `ZainPlatformRouter` contract
- Set `ZAINPLATFORM_ROUTER_ADDRESS` in backend `.env`
- Set `VITE_ROUTER_ADDRESS` in frontend `.env.local`
- Restart both servers

#### 5. "Cannot find module 'ethers'"
**Solution:** Run `npm install` in backend directory.

### Debug Mode

Enable detailed logging:
- Backend: Check console output
- Frontend: Open browser DevTools → Console

## 📝 License

MIT License

## 🤝 Contributing

1. Fork the repository
2. Create feature branch
3. Commit changes
4. Push to branch
5. Create Pull Request

## 📞 Support

For issues or questions:
- Check existing issues
- Create new issue with details
- Include error logs and steps to reproduce

## 🔒 Security

- Never commit `.env` files
- Keep API keys secure
- Verify contract code before deployment
- Use testnet for initial testing
- Audit smart contracts before mainnet deployment

## 📚 Additional Resources

- [1inch API Documentation](https://docs.1inch.io/)
- [MetaMask Documentation](https://docs.metamask.io/)
- [Ethereum Documentation](https://ethereum.org/en/developers/)
- [Vercel Documentation](https://vercel.com/docs)

---

**Built with ❤️ for ZainPlatform**
