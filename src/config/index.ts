/**
 * Configuration — ClawTrench
 * Dynamic risk mode: SL/TP, position size all adapt to market conditions.
 */

import dotenv from 'dotenv';
dotenv.config();

export const config = {
  solana: {
    rpcUrl:     process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
    privateKey: process.env.WALLET_PRIVATE_KEY || '',
    commitment: 'confirmed' as const,
  },

  twitter: {
    bearerToken:  process.env.TWITTER_BEARER_TOKEN  || '',
    apiKey:       process.env.TWITTER_API_KEY        || '',
    apiSecret:    process.env.TWITTER_API_SECRET     || '',
    accessToken:  process.env.TWITTER_ACCESS_TOKEN   || '',
    accessSecret: process.env.TWITTER_ACCESS_SECRET  || '',
  },

  trading: {
    enabled: process.env.TRADING_ENABLED === 'true',

    // Signal weights — sentiment-heavy for trench
    weights: {
      sentiment: parseFloat(process.env.WEIGHT_SENTIMENT || '0.5'),
      onchain:   parseFloat(process.env.WEIGHT_ONCHAIN   || '0.3'),
      technical: parseFloat(process.env.WEIGHT_TECHNICAL || '0.2'),
    },

    minConfidence: parseFloat(process.env.MIN_CONFIDENCE || '0.6'),

    // ── Dynamic SL/TP ─────────────────────────────────────────
    // Base values — actual values are adjusted per-trade by RiskManager
    // based on: volatility (ATR), liquidity depth, confidence score
    stopLoss: {
      base:    parseFloat(process.env.SL_BASE    || '20'),   // % — starting point
      min:     parseFloat(process.env.SL_MIN     || '10'),   // % — tightest allowed
      max:     parseFloat(process.env.SL_MAX     || '40'),   // % — widest allowed
      // High volatility → wider SL. Low volatility → tighter SL.
    },
    takeProfit: {
      base:    parseFloat(process.env.TP_BASE    || '150'),  // % — starting point
      min:     parseFloat(process.env.TP_MIN     || '50'),   // % — minimum target
      max:     parseFloat(process.env.TP_MAX     || '500'),  // % — max target (5x)
      // High momentum + strong sentiment → higher TP. Weak signal → tighter.
    },

    // ── Dynamic Position Sizing ───────────────────────────────
    // Size adapts to: liquidity, volatility, confidence, portfolio exposure
    positionSize: {
      min:           parseFloat(process.env.POS_MIN            || '0.05'),  // SOL — floor
      max:           parseFloat(process.env.POS_MAX            || '0.5'),   // SOL — ceiling
      // Actual size = f(confidence, liquidity, volatility, portfolio exposure)
      // High liquidity + high confidence → larger. Low liq + low conf → smaller.
      maxPortfolioRisk: parseFloat(process.env.MAX_PORTFOLIO_RISK || '0.15'), // 15% total at risk
    },

    // ── Other limits ──────────────────────────────────────────
    maxOpenPositions: parseInt(process.env.MAX_OPEN_POSITIONS || '3'),
    // No daily trade limit — bot runs as many as signal quality supports
    minLiquidity: parseFloat(process.env.MIN_LIQUIDITY || '5000'),  // $5k floor
    maxSlippage:  parseFloat(process.env.MAX_SLIPPAGE  || '15'),    // %
  },

  analysis: {
    sentimentTimeframe: parseInt(process.env.SENTIMENT_MINUTES || '5'),  // 5-minute window
    minMentions:        parseInt(process.env.MIN_MENTIONS      || '3'),
    whaleThreshold:     parseFloat(process.env.WHALE_THRESHOLD_SOL || '10'),
  },

  dashboard: {
    port:    parseInt(process.env.DASHBOARD_PORT || '3001'),
    enabled: process.env.DASHBOARD_ENABLED !== 'false',
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file:  process.env.LOG_FILE  || './logs/clawtrench.log',
  },
};

export function validateConfig(): void {
  const errors: string[] = [];

  if (config.trading.enabled && !config.solana.privateKey)
    errors.push('WALLET_PRIVATE_KEY required when trading is enabled');

  const ws = config.trading.weights;
  if (Math.abs(ws.sentiment + ws.onchain + ws.technical - 1) > 0.01)
    errors.push('Signal weights must sum to 1');

  const sl = config.trading.stopLoss;
  if (sl.min >= sl.max) errors.push('SL_MIN must be < SL_MAX');

  const tp = config.trading.takeProfit;
  if (tp.min >= tp.max) errors.push('TP_MIN must be < TP_MAX');

  const ps = config.trading.positionSize;
  if (ps.min >= ps.max) errors.push('POS_MIN must be < POS_MAX');

  if (errors.length) {
    errors.forEach(e => console.error(`[Config] ${e}`));
    process.exit(1);
  }
}
