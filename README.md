# ClawTrench Bot 🦞

Autonomous low-cap memecoin trading bot on Solana. Built for the trench.

> Dashboard: [clawtrench.vercel.app](https://clawtrench.vercel.app) | Follow: [@clawtrenchxyz](https://x.com/clawtrenchxyz)

## Strategy

Trades low-cap Solana memecoins using a multi-signal approach weighted heavily on sentiment — because trench coins are narrative-driven.

| Signal | Weight | Why |
|--------|--------|-----|
| Social Sentiment | 50% | Trench coins pump on narrative |
| On-chain Analysis | 30% | Wallet activity, holder growth |
| Technical | 20% | Volume, momentum confirmation |

## Risk Parameters

Tuned for low-liquidity, high-volatility trench conditions:

| Parameter | Value | Notes |
|-----------|-------|-------|
| Max position size | **0.1 SOL** | Small — thin liquidity |
| Stop loss | **-25%** | Wide — trench is volatile |
| Take profit | **+200%** | Moonshot targets only |
| Max open positions | **3** | Stay focused |
| Max trades/day | **20** | Active but controlled |
| Min pool liquidity | **$5,000** | Low-cap floor |
| Max slippage | **15%** | Thin pools, expect slippage |
| Confidence threshold | **60%** | Move fast or miss |
| Sentiment window | **1 hour** | Trench moves in minutes |

## Setup

```bash
npm install
cp .env.example .env
# Fill in your keys
npm run build
npm start
```

## Environment Variables

```env
SOLANA_RPC_URL=
WALLET_PRIVATE_KEY=
TWITTER_BEARER_TOKEN=
TRADING_ENABLED=false
```

See `.env.example` for full list.

## Disclaimer

⚠️ Not financial advice. Low-cap memecoin trading is extremely high risk. You can lose everything. DYOR.

## License

MIT
