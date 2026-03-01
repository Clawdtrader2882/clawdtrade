# ClawTrench Bot 🦞

Autonomous low-cap memecoin trading bot on Solana. Built for the trench.

> Dashboard: [clawtrench.vercel.app](https://clawtrench.vercel.app) | Follow: [@clawtrenchxyz](https://x.com/clawtrenchxyz)

## Strategy

Sentiment-heavy multi-signal approach with **fully dynamic risk** — SL, TP, and position size all adapt per-trade based on real-time market conditions.

| Signal | Weight | Why |
|--------|--------|-----|
| Social Sentiment | 50% | Trench coins pump on narrative |
| On-chain Analysis | 30% | Wallet activity, holder growth |
| Technical | 20% | Volume, momentum confirmation |

**Sentiment window: 5 minutes** — trench moves fast, stale data kills trades.

## Dynamic Risk System

Nothing is fixed. Every trade gets its own SL, TP, and size:

| Parameter | Range | Driver |
|-----------|-------|--------|
| Position size | 0.05 – 0.5 SOL | Confidence × liquidity ÷ volatility |
| Stop loss | 10% – 40% | Volatility (ATR) — high vol = wider SL |
| Take profit | 50% – 500% | Confidence × momentum score |
| Daily trade limit | **None** | Signal quality controls quantity |

### How it works

```
High volatility  → wider SL (survive the shakeout)
Low volatility   → tighter SL (clean exit)

High confidence + momentum → ride for 3–5x
Weak signal               → take profit at 50% and move on

High liquidity + high confidence → larger position
Thin pool + weak signal          → minimum size (0.05 SOL)
```

## Fixed Limits

| Parameter | Value |
|-----------|-------|
| Max open positions | 3 |
| Min pool liquidity | $5,000 |
| Max slippage | 15% |
| Min confidence to trade | 60% |

## Setup

```bash
npm install
cp .env.example .env
# Fill in your keys
npm run build
npm start
```

## Key Environment Variables

```env
SOLANA_RPC_URL=
WALLET_PRIVATE_KEY=
TWITTER_BEARER_TOKEN=
TRADING_ENABLED=false

# Dynamic SL range (%)
SL_MIN=10
SL_MAX=40

# Dynamic TP range (%)
TP_MIN=50
TP_MAX=500

# Dynamic position size range (SOL)
POS_MIN=0.05
POS_MAX=0.5

# Sentiment window
SENTIMENT_MINUTES=5
```

## Disclaimer

⚠️ Not financial advice. Low-cap memecoin trading is extremely high risk. Dynamic risk does not prevent losses. DYOR.

## License

MIT
