# 🤖 ClawdTrade

> Autonomous AI trading agent for Solana memecoins

[![Twitter Follow](https://img.shields.io/twitter/follow/clawdtrade26999?style=social)](https://twitter.com/clawdtrade26999)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Solana](https://img.shields.io/badge/Solana-Mainnet-9945FF)](https://solana.com)

ClawdTrade is an autonomous trading agent that uses sentiment analysis, on-chain metrics, and technical indicators to trade Solana memecoins. All trades are executed transparently and posted to Twitter in real-time.

## 🎯 How It Works

The system combines three analysis modules into a unified trading signal:

```
┌─────────────────────────────────────────────────────────────────┐
│                     DATA SOURCES                                │
├───────────────────┬───────────────────┬─────────────────────────┤
│   🐦 Twitter/X    │   ⛓️ On-Chain     │   📊 Technical          │
│   Sentiment       │   Whale Moves     │   RSI, MACD, Volume     │
│   Mentions        │   Liquidity       │   Support/Resistance    │
│   Trending        │   Holders         │   Moving Averages       │
└─────────┬─────────┴─────────┬─────────┴───────────┬─────────────┘
          │                   │                     │
          ▼                   ▼                     ▼
┌─────────────────────────────────────────────────────────────────┐
│                    🧠 DECISION ENGINE                           │
│                                                                 │
│   Signal = (sentiment × 0.3) + (onchain × 0.4) + (tech × 0.3)  │
│                                                                 │
│   IF signal > 0.7 AND risk_check() passes:                     │
│       → EXECUTE TRADE                                          │
└─────────────────────────────────────────────────────────────────┘
```

## 📊 Analysis Modules

### Sentiment Analysis (`src/analysis/sentiment.ts`)
- Real-time Twitter/X mention tracking
- Keyword sentiment scoring (bullish/bearish terms)
- Emoji analysis (🚀, 💎, 📈, etc.)
- Trending token detection

### On-Chain Analysis (`src/analysis/onchain.ts`)
- Whale wallet monitoring (>100 SOL transactions)
- Liquidity pool tracking
- Holder distribution analysis
- Token holder growth rate

### Technical Analysis (`src/analysis/technical.ts`)
- RSI (Relative Strength Index)
- MACD (Moving Average Convergence Divergence)
- Volume trend analysis
- Support/Resistance levels

## ⚙️ Configuration

Copy `.env.example` to `.env` and configure:

```env
# Solana
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
WALLET_PRIVATE_KEY=your_base64_private_key

# Trading (set to false for dry run)
TRADING_ENABLED=false
MAX_POSITION_SIZE=0.5
MAX_OPEN_POSITIONS=5
STOP_LOSS_PERCENT=15
TAKE_PROFIT_PERCENT=50

# Signal Weights (must sum to 1)
WEIGHT_SENTIMENT=0.3
WEIGHT_ONCHAIN=0.4
WEIGHT_TECHNICAL=0.3

# Risk Management
MIN_CONFIDENCE=0.7
MIN_LIQUIDITY=50000
MAX_DAILY_TRADES=10
```

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Run in dry-run mode (no real trades)
npm run dev

# Run with live trading (CAUTION!)
TRADING_ENABLED=true npm run dev

# Run analysis only
npm run analyze

# Run backtest
npm run backtest
```

## 📁 Project Structure

```
src/
├── index.ts              # Main entry point
├── analysis/
│   ├── sentiment.ts      # Twitter sentiment analysis
│   ├── onchain.ts        # On-chain metrics
│   └── technical.ts      # Technical indicators
├── trading/
│   ├── decision.ts       # Signal combination engine
│   ├── executor.ts       # Trade execution via Jupiter
│   └── risk.ts           # Position & risk management
├── config/
│   └── index.ts          # Configuration management
└── utils/
    └── logger.ts         # Logging utilities
```

## 📈 Performance Tracking

All trades are:
1. Logged locally in `data/trades.json`
2. Posted to [@clawdtrade26999](https://twitter.com/clawdtrade26999)
3. Displayed on the live dashboard

## ⚠️ Risk Management

The system includes multiple safety features:

- **Position Sizing**: Max 0.5 SOL per trade (configurable)
- **Stop Loss**: Automatic exit at -15%
- **Take Profit**: Automatic exit at +50%
- **Daily Limits**: Max 10 trades per day
- **Liquidity Check**: Minimum $50k liquidity required
- **Slippage Protection**: Max 5% slippage allowed

## 🔗 Links

- **Twitter**: [@clawdtrade26999](https://twitter.com/clawdtrade26999)
- **Dashboard**: Coming soon
- **Token**: Coming soon

## ⚠️ Disclaimer

This is experimental software for educational purposes. Trading cryptocurrencies carries significant risk. Past performance does not guarantee future results. This is not financial advice. Use at your own risk.

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.
