/**
 * ClawTrench — Autonomous Memecoin Trading Bot
 *
 * Dynamic risk mode: SL, TP, and position size adapt per-trade
 * based on volatility, liquidity, confidence, and momentum.
 */

import { config, validateConfig } from './config';
import { SentimentAnalyzer } from './analysis/sentiment';
import { OnChainAnalyzer } from './analysis/onchain';
import { TechnicalAnalyzer } from './analysis/technical';
import { DecisionEngine } from './trading/decision';
import { TradeExecutor } from './trading/executor';
import { RiskManager, MarketContext } from './trading/risk';
import { Logger } from './utils/logger';
import cron from 'node-cron';

const logger = new Logger('Main');

// Types
interface AnalysisResult {
  tokenAddress:  string;
  sentiment:     number;
  onchain:       number;
  technical:     number;
  decision:      'BUY' | 'SELL' | 'HOLD';
  confidence:    number;
  riskApproved:  boolean;
  marketContext: MarketContext;
  timestamp:     Date;
}

interface TradeResult {
  success:  boolean;
  txHash?:  string;
  error?:   string;
}

class ClawTrench {
  private sentiment: SentimentAnalyzer;
  private onchain:   OnChainAnalyzer;
  private technical: TechnicalAnalyzer;
  private decision:  DecisionEngine;
  private executor:  TradeExecutor;
  private risk:      RiskManager;
  private running:   boolean = false;

  constructor() {
    logger.info('Initializing ClawTrench...');

    this.sentiment = new SentimentAnalyzer(config.twitter.bearerToken);
    this.onchain   = new OnChainAnalyzer(config.solana.rpcUrl, config.analysis.whaleThreshold);
    this.technical = new TechnicalAnalyzer();
    this.decision  = new DecisionEngine(config.trading.weights);
    this.executor  = new TradeExecutor(config.solana.privateKey);

    this.risk = new RiskManager({
      positionSize:    config.trading.positionSize,
      stopLoss:        config.trading.stopLoss,
      takeProfit:      config.trading.takeProfit,
      maxOpenPositions: config.trading.maxOpenPositions,
      minLiquidity:    config.trading.minLiquidity,
      maxSlippage:     config.trading.maxSlippage,
    });

    logger.info('All modules initialized');
  }

  /**
   * Analyze a token — runs all three signal modules in parallel
   */
  async analyzeToken(tokenAddress: string): Promise<AnalysisResult> {
    logger.info(`Analyzing: ${tokenAddress.slice(0, 8)}...`);

    const [sentimentScore, onchainScore, technicalScore] = await Promise.all([
      this.sentiment.analyze(tokenAddress),
      this.onchain.analyze(tokenAddress),
      this.technical.analyze(tokenAddress),
    ]);

    const decision = this.decision.evaluate({
      sentiment:  sentimentScore,
      onchain:    onchainScore,
      technical:  technicalScore,
    });

    // Build market context for dynamic risk calculation
    const marketContext: MarketContext = {
      liquidityUsd:  0,         // Will be populated in production
      volatilityPct: 30,        // Baseline trench volatility
      confidence:    decision.confidence,
      momentumScore: technicalScore,
    };

    const riskApproved = this.risk.canEnter(tokenAddress, decision.confidence);

    return {
      tokenAddress,
      sentiment:     sentimentScore,
      onchain:       onchainScore,
      technical:     technicalScore,
      decision:      decision.action,
      confidence:    decision.confidence,
      riskApproved,
      marketContext,
      timestamp:     new Date(),
    };
  }

  /**
   * Execute trade with dynamically calculated SL/TP/size
   */
  async executeTrade(analysis: AnalysisResult): Promise<TradeResult | null> {
    if (!analysis.riskApproved || analysis.decision !== 'BUY') return null;
    if (analysis.confidence < config.trading.minConfidence) return null;

    const portfolioSol = await this.executor.getBalance();
    const entryPrice   = await this.onchain.getCurrentPrice(analysis.tokenAddress);

    // Dynamic levels — adapts to market conditions
    const levels = this.risk.calculateLevels(
      analysis.marketContext,
      entryPrice,
      portfolioSol
    );

    logger.info(
      `Trade: ${levels.positionSizeSol} SOL | ` +
      `SL: -${levels.stopLossPct}% | TP: +${levels.takeProfitPct}%`
    );

    const result = await this.executor.buy(analysis.tokenAddress, levels.positionSizeSol);

    if (result.success) {
      this.risk.recordEntry(analysis.tokenAddress, levels, entryPrice);
    }

    return result;
  }

  /**
   * Check open positions against dynamic SL/TP levels
   */
  async managePositions(): Promise<void> {
    const positions = this.risk.getOpenPositions();

    for (const pos of positions) {
      const currentPrice = await this.onchain.getCurrentPrice(pos.tokenAddress);
      if (currentPrice === 0) continue;

      const pnlPct = ((currentPrice - pos.entryPrice) / pos.entryPrice) * 100;

      if (pnlPct <= -pos.stopLossPct) {
        logger.info(`SL hit: ${pos.tokenAddress.slice(0, 8)} | ${pnlPct.toFixed(2)}%`);
        await this.executor.sell(pos.tokenAddress, pos.amount);
        this.risk.recordExit(pos.tokenAddress, 'STOP_LOSS');
      } else if (pnlPct >= pos.takeProfitPct) {
        logger.info(`TP hit: ${pos.tokenAddress.slice(0, 8)} | +${pnlPct.toFixed(2)}%`);
        await this.executor.sell(pos.tokenAddress, pos.amount);
        this.risk.recordExit(pos.tokenAddress, 'TAKE_PROFIT');
      }
    }
  }

  async run(): Promise<void> {
    if (this.running) return;
    this.running = true;

    validateConfig();
    logger.info('ClawTrench started');

    // Scan for opportunities every 5 minutes (matches sentiment window)
    cron.schedule('*/5 * * * *', async () => {
      try {
        const tokens = await this.sentiment.getTrendingTokens();
        for (const token of tokens.slice(0, 5)) {
          const analysis = await this.analyzeToken(token);
          await this.executeTrade(analysis);
        }
      } catch (err) {
        logger.error('Scan error:', err);
      }
    });

    // Position management every minute
    cron.schedule('* * * * *', async () => {
      try {
        await this.managePositions();
      } catch (err) {
        logger.error('Position management error:', err);
      }
    });

    logger.info('Running — sentiment window: 5min | dynamic SL/TP/size active');
  }

  stop(): void {
    this.running = false;
    logger.info('ClawTrench stopped');
  }
}

const bot = new ClawTrench();

if (require.main === module) {
  bot.run().catch(console.error);

  process.on('SIGINT', () => {
    bot.stop();
    process.exit(0);
  });
}

export { ClawTrench };
