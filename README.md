# JokeVault

JokeVault is a Web3 reward platform where users submit jokes and earn USDC rewards if their joke passes an AI scoring threshold.

Donors fund the reward pool, and smart contracts automatically distribute funds to eligible users.  
All transactions are transparent on-chain.

---

## 🚀 Core Idea

JokeVault introduces a **Proof-of-Humor** mechanism:

- User submits a joke
- AI model scores the joke (1–5)
- If score > 3 → user can claim reward
- Funds are distributed from a donor-funded USDC pool

No manual approval. No centralized custody of funds.

---

## 🏗 System Architecture

JokeVault uses a hybrid Web2 + Web3 architecture:

User → Frontend → Backend (AI + Signature) → Smart Contract → USDC Transfer

### Layer Breakdown

### 1️⃣ Frontend
- Next.js 15
- React + TypeScript
- TailwindCSS
- RainbowKit + wagmi + viem (Wallet Auth & contract calls)

Responsibilities:
- Wallet connection
- Joke submission
- Donation UI
- Claim UI
- Pool balance display

---

### 2️⃣ AI Scoring Layer (Off-chain)

- HuggingFace Inference API
- Model: `distilbert/distilbert-base-uncased-finetuned-sst-2-english` (sentiment)

Process:
1. User submits joke
2. Backend sends joke to AI
3. AI returns sentiment score
4. Backend converts P(positive) → humor score: `1 + round(p × 4)` (1–5)
5. If score > 3, backend signs an EIP-712 `Claim(user, score, nonce, expiry)`
6. Returns score + signature (no signature when the score is too low)

Why backend?
Smart contracts cannot call AI directly.
Frontend cannot be trusted.
Backend signs proof for on-chain verification.

---

### 3️⃣ Smart Contract (On Base Sepolia)

Written in Solidity.

Core functions:

- `fund(uint256 amount)`
- `claim(uint256 score, uint256 nonce, uint256 expiry, bytes signature)`
- `poolBalance()`
- Owner-only: `setSigner(address)`, `setRewardAmount(uint256)`. The owner **cannot** withdraw pool funds.

Contract Responsibilities:
- Hold USDC
- Verify backend signature
- Prevent double claims
- Check pool balance
- Transfer reward
- Emit events

---

## 💰 Money Flow

### Donor Funding Flow

1. Donor connects wallet
2. Approves USDC
3. Calls `fund()`
4. USDC transferred to contract
5. Event emitted

Donor → USDC → JokeVault Contract

---

### Reward Claim Flow

1. User submits joke
2. Backend signs valid score
3. User calls `claim(score, nonce, expiry, signature)`
4. Contract verifies:
   - score > threshold
   - signature valid
   - pool has balance
   - user not already claimed
5. Contract transfers reward

JokeVault Contract → User Wallet

---

## 🔐 Security Design

### Signature Verification
Prevents frontend score manipulation.

The backend signs EIP-712 typed data, so the signature is bound to the wallet, the score, a one-time nonce, an expiry time, the chain ID and the contract address:
```
Claim(address user, uint256 score, uint256 nonce, uint256 expiry)
domain: { name: "JokeVault", version: "1", chainId, verifyingContract }
```
The contract rebuilds this hash with `msg.sender` as `user`, so a signature can't be used by another wallet.

### Anti-Abuse Measures
- One claim per wallet
- Nonce per claim
- Pool balance check
- Backend rate limiting
- Signature expiration window

### Empty Pool Protection
```
if (usdc.balanceOf(address(this)) < reward) revert PoolEmpty();
```

---

## 📊 Transparency

- All donations and payouts are visible on BaseScan
- Pool balance publicly verifiable
- Events emitted:
  - Funded
  - Claimed

---

## 🧠 Future Expansion

- Proof-of-Wisdom (AI originality scoring)
- Time-based claim limits
- Sybil resistance
- Identity verification
- Dynamic reward system
- On-chain reputation scoring

---

## ⚙️ Tech Stack

Frontend:
- Next.js 15
- React (TypeScript)
- TailwindCSS
- RainbowKit + wagmi + viem

Backend:
- Node.js (Express 5, TypeScript)
- ethers.js v6 (EIP-712 signing)
- HuggingFace Inference API

Blockchain:
- Base Sepolia
- Solidity ^0.8.x
- USDC (ERC20)
- Base Public RPC

Deployment:
- Vercel (Frontend)
- Hardhat 3 (Smart Contract build, test & deploy)

Database:
- None (events stored on-chain)
- Backend may use lightweight store for nonce tracking

---

## 📁 Project Structure

```
contracts/   Hardhat 3 project: JokeVault.sol, MockUSDC.sol, tests, deploy scripts
backend/     Express API: POST /score, GET /health
frontend/    Next.js 15: landing page at /, app at /app (pool stats, joke submission + claim, donations)
```

---

## 🛠 Getting Started (local)

Requirements: Node.js 22+ and npm.

```bash
# 1. Install dependencies
(cd contracts && npm install) && (cd backend && npm install) && (cd frontend && npm install)

# 2. Start a local chain (terminal 1)
cd contracts && npm run node

# 3. Deploy MockUSDC + JokeVault, mint test USDC, seed the pool (terminal 2)
cd contracts && npm run deploy:local
```

The deploy script prints a `backend/.env` block and a `frontend/.env.local` block. Copy each into place, starting from the `.env.example` file in that folder.

```bash
# 4. Run the backend (terminal 2)
cd backend && npm run dev          # http://localhost:4000

# 5. Run the frontend (terminal 3)
cd frontend && npm run dev         # landing http://localhost:3000, app /app
```

In your wallet, add the Hardhat network (RPC `http://127.0.0.1:8545`, chain ID `31337`) and import one of the test accounts that `npm run node` prints. Those keys are public, so use them only locally.

Without `HF_API_TOKEN`, the backend uses a deterministic **dev-only heuristic scorer**. The UI labels it when it's active.

### Tests

```bash
cd contracts && npm test                 # 21 contract tests
cd backend   && npm test                 # 36 API / scoring / signing tests
cd frontend  && npm run lint && npm run build

# Full-stack smoke test (needs node + deploy:local + backend running)
cd contracts && VAULT=<JokeVault address> npm run smoke:local
```

---

## 🚀 Deploying to Base Sepolia

1. **Contract:** fill `contracts/.env` (see `.env.example`), export it, then run `npm run deploy:base-sepolia`.
   - `SIGNER_ADDRESS` is the backend signer's **address**. Its private key goes only in the backend config.
   - `USDC_ADDRESS` defaults to Circle's Base Sepolia USDC.
2. **Backend:** set `SIGNER_PRIVATE_KEY`, `CONTRACT_ADDRESS`, `CHAIN_ID=84532`, `HF_API_TOKEN` and `CORS_ORIGIN` (your frontend URL), then run `npm run build && npm start`.
3. **Frontend (Vercel):** set the `NEXT_PUBLIC_*` variables from `frontend/.env.example`. `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` (free from Reown) enables mobile and WalletConnect wallets.

---

## 📌 Project Status

MVP: contracts, backend and frontend are implemented and tested locally. Not yet deployed to Base Sepolia.

Known limitations:
- The nonce store and rate limiter are in memory. Run a single backend instance, or move them to Redis.
- Sentiment is only a stand-in for humor, so scores are a rough proxy.

This is an experimental reward protocol demonstrating AI + Smart Contract integration for automated incentive distribution.

---

## ⚠️ Disclaimer

This project is experimental and not audited.
Do not use real funds without proper security review.

---

## 📄 License

MIT
