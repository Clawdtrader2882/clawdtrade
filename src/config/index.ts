/**
 * Configuration
 * 
 * All configurable parameters for the trading system.
 * Tuned for low-cap memecoin / trench trading on Solana.
 */

import dotenv from 'dotenv';
dotenv.config();

export const config = {
  // Solana Configuration
  solana: {
    rpcUrl: process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
    privateKey: process.env.WALLET_PRIVATE_KEY || '',
    commitment: 'confirmed' as const,
  },
  
  // Twitter/X Configuration
  twitter: {
    bearerToken: process.env.TWITTER_BEARER_TOKEN || '',
    apiKey: process.env.TWITTER_API_KEY || '',
    apiSecret: process.env.TWITTER_API_SECRET || '',
    accessToken: process.env.TWITTER_ACCESS_TOKEN || '',
    accessSecret: process.env.TWITTER_ACCESS_SECRET || '',
  },
  
  // Trading Configuration — trench / low-cap memecoin mode
  trading: {
    enabled: process.env.TRADING_ENABLED === 'true',
    
    // Signal weights (must sum to 1)
    // Sentiment-heavy: trench coins are narrative-driven
    weights: {
      sentiment: parseFloat(process.env.WEIGHT_SENTIMENT || '0.5'),
      onchain:   parseFloat(process.env.WEIGHT_ONCHAIN   || '0.3'),
      technical: parseFloat(process.env.WEIGHT_TECHNICAL || '0.2'),
    },
    
    // Confidence threshold — slightly lower, act fast in trench
    minConfidence: parseFloat(process.env.MIN_CONFIDENCE || '0.6'),
    
    // Wider SL to survive volatility; big TP targets for moonshots
    stopLossPercent:   parseFloat(process.env.STOP_LOSS_PERCENT   || '25'),
    takeProfitPercent: parseFloat(process.env.TAKE_PROFIT_PERCENT || '200'),
    
    // Risk parameters — small size, high slippage tolerance, low liquidity floor
    risk: {
      maxPositionSize:   parseFloat(process.env.MAX_POSITION_SIZE   || '0.1'),   // 0.1 SOL max per trade
      maxOpenPositions:  parseInt(process.env.MAX_OPEN_POSITIONS     || '3'),     // stay focused
      maxDailyTrades:    parseInt(process.env.MAX_DAILY_TRADES       || '20'),    // more active
      maxPortfolioRisk:  parseFloat(process.env.MAX_PORTFOLIO_RISK   || '0.15'),  // 15% max at risk
      minLiquidity:      parseFloat(process.env.MIN_LIQUIDITY        || '5000'),  // $5k min — trench pools
      maxSlippage:       parseFloat(process.env.MAX_SLIPPAGE         || '15'),    // 15% — thin liquidity
    },
  },
  
  // Analysis Configuration
  analysis: {
    sentimentTimeframe: parseInt(process.env.SENTIMENT_HOURS       || '1'),    // 1h window — trench moves fast
    minMentions:        parseInt(process.env.MIN_MENTIONS           || '5'),    // low bar for new coins
    whaleThreshold:     parseFloat(process.env.WHALE_THRESHOLD_SOL || '10'),   // 10 SOL = whale in trench
  },
  
  // Dashboard Configuration
  dashboard: {
    port:    parseInt(process.env.DASHBOARD_PORT || '3001'),
    enabled: process.env.DASHBOARD_ENABLED !== 'false',
  },
  
  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file:  process.env.LOG_FILE  || './logs/clawtrench.log',
  },
};

// Validate required config
export function validateConfig(): void {
  const errors: string[] = [];
  
  if (config.trading.enabled && !config.solana.privateKey) {
    errors.push('WALLET_PRIVATE_KEY required when trading is enabled');
  }
  
  const weightSum = 
    config.trading.weights.sentiment + 
    config.trading.weights.onchain + 
    config.trading.weights.technical;
  
  if (Math.abs(weightSum - 1) > 0.01) {
    errors.push(`Signal weights must sum to 1 (currently ${weightSum})`);
  }
  
  if (errors.length > 0) {
    console.error('Configuration errors:');
    errors.forEach(e => console.error(`  - ${e}`));
    process.exit(1);
  }
}
