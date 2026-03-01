/**
 * Risk Manager — Trench Edition
 * 
 * Tuned for low-cap memecoin trading:
 * - Small position sizes (thin liquidity)
 * - Wide stop losses (high volatility)
 * - Large take profit targets (asymmetric upside)
 * - Low liquidity floor ($5k+)
 * - High slippage tolerance (15%)
 */

interface RiskConfig {
  maxPositionSize: number;    // Max SOL per trade (default 0.1)
  maxOpenPositions: number;   // Max concurrent positions (default 3)
  maxDailyTrades: number;     // Max trades per day (default 20)
  maxPortfolioRisk: number;   // Max % of portfolio at risk (default 0.15)
  minLiquidity: number;       // Min pool liquidity in USD (default $5k)
  maxSlippage: number;        // Max acceptable slippage % (default 15%)
}

interface Position {
  tokenAddress: string;
  entryPrice: number;
  amount: number;
  entryTime: Date;
  stopLoss: number;
  takeProfit: number;
}

export class RiskManager {
  private config: RiskConfig;
  private positions: Map<string, Position> = new Map();
  private dailyTrades: number = 0;
  private lastTradeDate: string = '';
  
  constructor(config: RiskConfig) {
    this.config = config;
  }
  
  /**
   * Check if we can enter a new position
   */
  checkEntry(tokenAddress: string, confidence: number): boolean {
    const today = new Date().toISOString().split('T')[0];
    if (today !== this.lastTradeDate) {
      this.dailyTrades = 0;
      this.lastTradeDate = today;
    }
    
    if (this.dailyTrades >= this.config.maxDailyTrades) {
      console.log('[Risk] Daily trade limit reached');
      return false;
    }
    
    if (this.positions.size >= this.config.maxOpenPositions) {
      console.log('[Risk] Max open positions reached');
      return false;
    }
    
    if (this.positions.has(tokenAddress)) {
      console.log('[Risk] Already in this token');
      return false;
    }
    
    // Lower confidence threshold for trench — move fast or miss
    if (confidence < 0.6) {
      console.log('[Risk] Confidence too low');
      return false;
    }
    
    return true;
  }
  
  /**
   * Calculate position size.
   * Trench: always small. Scale slightly with confidence.
   * Never exceed maxPositionSize (0.1 SOL by default).
   */
  calculatePositionSize(confidence: number): number {
    // 0.05–0.1 SOL range based on confidence
    const minSize = this.config.maxPositionSize * 0.5;
    const size = minSize + (this.config.maxPositionSize - minSize) * confidence;
    return Math.round(Math.min(size, this.config.maxPositionSize) * 10000) / 10000;
  }
  
  /**
   * Record entry — uses wide SL and moonshot TP for trench
   */
  recordEntry(
    tokenAddress: string,
    amount: number,
    entryPrice: number = 0,
    stopLossPercent: number = 25,    // default 25%
    takeProfitPercent: number = 200  // default 2x
  ): void {
    const position: Position = {
      tokenAddress,
      entryPrice,
      amount,
      entryTime: new Date(),
      stopLoss:   entryPrice * (1 - stopLossPercent / 100),
      takeProfit: entryPrice * (1 + takeProfitPercent / 100),
    };
    
    this.positions.set(tokenAddress, position);
    this.dailyTrades++;
    
    console.log(
      `[Risk] Entry: ${tokenAddress.slice(0, 8)}... | ` +
      `${amount} SOL | SL: -${stopLossPercent}% | TP: +${takeProfitPercent}%`
    );
  }
  
  /**
   * Record exit
   */
  recordExit(tokenAddress: string, reason: 'STOP_LOSS' | 'TAKE_PROFIT' | 'MANUAL'): void {
    if (!this.positions.has(tokenAddress)) return;
    this.positions.delete(tokenAddress);
    console.log(`[Risk] Exit: ${tokenAddress.slice(0, 8)}... | ${reason}`);
  }
  
  getOpenPositions(): Position[] {
    return Array.from(this.positions.values());
  }
  
  getExposure(): { totalSol: number; positionCount: number } {
    let totalSol = 0;
    for (const p of this.positions.values()) totalSol += p.amount;
    return { totalSol, positionCount: this.positions.size };
  }
  
  /**
   * Liquidity check — trench floor is $5k
   */
  async checkLiquidity(tokenAddress: string, liquidityUsd: number): Promise<boolean> {
    if (liquidityUsd < this.config.minLiquidity) {
      console.log(`[Risk] Liquidity too low: $${liquidityUsd.toLocaleString()} < $${this.config.minLiquidity.toLocaleString()}`);
      return false;
    }
    return true;
  }
  
  getSummary(): object {
    const { totalSol, positionCount } = this.getExposure();
    return {
      openPositions:       positionCount,
      totalExposureSol:    totalSol,
      dailyTradesUsed:     this.dailyTrades,
      dailyTradesLeft:     this.config.maxDailyTrades - this.dailyTrades,
      maxPositionSizeSol:  this.config.maxPositionSize,
      minLiquidityUsd:     this.config.minLiquidity,
      maxSlippagePct:      this.config.maxSlippage,
    };
  }
}
