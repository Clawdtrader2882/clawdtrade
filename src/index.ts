/**
 * ClawdTrade - Autonomous AI Trading Agent
 * 
 * Main entry point for the trading system.
 * Combines sentiment analysis, on-chain metrics, and ML signals
 * to make autonomous trading decisions on Solana memecoins.
 */

import { config } from './config';
import { SentimentAnalyzer } from './analysis/sentiment';
import { OnChainAnalyzer } from './analysis/onchain';
import { TechnicalAnalyzer } from './analysis/technical';
import { DecisionEngine } from './trading/decision';
import { TradeExecutor } from './trading/executor';
import { RiskManager } from './trading/risk';
import { Logger } from './utils/logger';
import cron from 'node-cron';

const logger = new Logger('Main');

class ClawdTrade {
  private sentiment: SentimentAnalyzer;
  private onchain: OnChainAnalyzer;
  private technical: TechnicalAnalyzer;
  private decision: DecisionEngine;
  private executor: TradeExecutor;
  private risk: RiskManager;
  private isRunning: boolean = false;

  constructor() {
    logger.info('Initializing ClawdTrade...');
    
    this.sentiment = new SentimentAnalyzer(config.twitter.bearerToken);
    this.onchain = new OnChainAnalyzer(config.solana.rpcUrl);
    this.technical = new TechnicalAnalyzer();
    this.decision = new DecisionEngine(config.trading.weights);
    this.executor = new TradeExecutor(config.solana.privateKey);
    this.risk = new RiskManager(config.trading.risk);
    
    logger.info('All modules initialized');
  }

  /**
   * Analyze a token and return trading signal
   */
  async analyzeToken(tokenAddress: string): Promise<AnalysisResult> {
    logger.info(`Analyzing token: ${tokenAddress.slice(0, 8)}...`);
    
    // Parallel analysis for speed
    const [sentimentScore, onchainScore, technicalScore] = await Promise.all([
      this.sentiment.analyze(tokenAddress),
      this.onchain.analyze(tokenAddress),
      this.technical.analyze(tokenAddress),
    ]);
    
    // Combine signals through decision engine
    const decision = this.decision.evaluate({
      sentiment: sentimentScore,
      onchain: onchainScore,
      technical: technicalScore,
    });
    
    // Risk check
    const riskApproved = this.risk.checkEntry(tokenAddress, decision.confidence);
    
    return {
      tokenAddress,
      sentiment: sentimentScore,
      onchain: onchainScore,
      technical: technicalScore,
      decision: decision.action,
      confidence: decision.confidence,
      riskApproved,
      timestamp: new Date(),
    };
  }

  /**
   * Execute trade if conditions are met
   */
  async executeTrade(analysis: AnalysisResult): Promise<TradeResult | null> {
    if (!analysis.riskApproved) {
      logger.warn(`Risk check failed for ${analysis.tokenAddress}`);
      return null;
    }
    
    if (analysis.decision !== 'BUY' || analysis.confidence < config.trading.minConfidence) {
      logger.info(`No trade: decision=${analysis.decision}, confidence=${analysis.confidence}`);
      return null;
    }
    
    const positionSize = this.risk.calculatePositionSize(analysis.confidence);
    
    logger.info(`Executing BUY: ${positionSize} SOL on ${analysis.tokenAddress}`);
    
    const result = await this.executor.buy(analysis.tokenAddress, positionSize);
    
    if (result.success) {
      this.risk.recordEntry(analysis.tokenAddress, positionSize);
      logger.info(`Trade executed: ${result.txHash}`);
    }
    
    return result;
  }

  /**
   * Check and manage open positions
   */
  async managePositions(): Promise<void> {
    const openPositions = this.risk.getOpenPositions();
    
    for (const position of openPositions) {
      const currentPrice = await this.onchain.getCurrentPrice(position.tokenAddress);
      const pnlPercent = ((currentPrice - position.entryPrice) / position.entryPrice) * 100;
      
      // Check stop loss
      if (pnlPercent <= -config.trading.stopLossPercent) {
        logger.info(`Stop loss triggered for ${position.tokenAddress}: ${pnlPercent.toFixed(2)}%`);
        await this.executor.sell(position.tokenAddress, position.amount);
        this.risk.recordExit(position.tokenAddress, 'STOP_LOSS');
      }
      
      // Check take profit
      if (pnlPercent >= config.trading.takeProfitPercent) {
        logger.info(`Take profit triggered for ${position.tokenAddress}: ${pnlPercent.toFixed(2)}%`);
        await this.executor.sell(position.tokenAddress, position.amount);
        this.risk.recordExit(position.tokenAddress, 'TAKE_PROFIT');
      }
    }
  }

  /**
   * Main trading loop
   */
  async run(): Promise<void> {
    if (this.isRunning) {
      logger.warn('Already running');
      return;
    }
    
    this.isRunning = true;
    logger.info('ClawdTrade started');
    
    // Scan for opportunities every 5 minutes
    cron.schedule('*/5 * * * *', async () => {
      try {
        const opportunities = await this.sentiment.getTrendingTokens();
        
        for (const token of opportunities.slice(0, 5)) {
          const analysis = await this.analyzeToken(token);
          await this.executeTrade(analysis);
        }
      } catch (error) {
        logger.error('Scan error:', error);
      }
    });
    
    // Manage positions every minute
    cron.schedule('* * * * *', async () => {
      try {
        await this.managePositions();
      } catch (error) {
        logger.error('Position management error:', error);
      }
    });
    
    logger.info('Cron jobs scheduled');
  }

  /**
   * Stop the trading system
   */
  stop(): void {
    this.isRunning = false;
    logger.info('ClawdTrade stopped');
  }
}

// Types
interface AnalysisResult {
  tokenAddress: string;
  sentiment: number;
  onchain: number;
  technical: number;
  decision: 'BUY' | 'SELL' | 'HOLD';
  confidence: number;
  riskApproved: boolean;
  timestamp: Date;
}

interface TradeResult {
  success: boolean;
  txHash?: string;
  error?: string;
}

// Main
const bot = new ClawdTrade();

if (require.main === module) {
  bot.run().catch(console.error);
  
  process.on('SIGINT', () => {
    bot.stop();
    process.exit(0);
  });
}

export { ClawdTrade };
