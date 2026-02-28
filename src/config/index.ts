/**
 * Configuration
 * 
 * All configurable parameters for the trading system.
 * Load from environment variables with sensible defaults.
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
  
  // Trading Configuration
  trading: {
    enabled: process.env.TRADING_ENABLED === 'true',
    
    // Signal weights (must sum to 1)
    weights: {
      sentiment: parseFloat(process.env.WEIGHT_SENTIMENT || '0.3'),
      onchain: parseFloat(process.env.WEIGHT_ONCHAIN || '0.4'),
      technical: parseFloat(process.env.WEIGHT_TECHNICAL || '0.3'),
    },
    
    // Thresholds
    minConfidence: parseFloat(process.env.MIN_CONFIDENCE || '0.7'),
    stopLossPercent: parseFloat(process.env.STOP_LOSS_PERCENT || '15'),
    takeProfitPercent: parseFloat(process.env.TAKE_PROFIT_PERCENT || '50'),
    
    // Risk parameters
    risk: {
      maxPositionSize: parseFloat(process.env.MAX_POSITION_SIZE || '0.5'),
      maxOpenPositions: parseInt(process.env.MAX_OPEN_POSITIONS || '5'),
      maxDailyTrades: parseInt(process.env.MAX_DAILY_TRADES || '10'),
      maxPortfolioRisk: parseFloat(process.env.MAX_PORTFOLIO_RISK || '0.2'),
      minLiquidity: parseFloat(process.env.MIN_LIQUIDITY || '50000'),
      maxSlippage: parseFloat(process.env.MAX_SLIPPAGE || '5'),
    },
  },
  
  // Analysis Configuration
  analysis: {
    sentimentTimeframe: parseInt(process.env.SENTIMENT_HOURS || '24'),
    minMentions: parseInt(process.env.MIN_MENTIONS || '10'),
    whaleThreshold: parseFloat(process.env.WHALE_THRESHOLD_SOL || '100'),
  },
  
  // Dashboard Configuration
  dashboard: {
    port: parseInt(process.env.DASHBOARD_PORT || '3001'),
    enabled: process.env.DASHBOARD_ENABLED !== 'false',
  },
  
  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: process.env.LOG_FILE || './logs/clawdtrade.log',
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
