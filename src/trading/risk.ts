/**
 * Risk Manager
 * 
 * Controls position sizing, portfolio exposure, and risk limits.
 * Prevents overexposure and enforces trading discipline.
 */

interface RiskConfig {
  maxPositionSize: number;      // Max SOL per trade
  maxOpenPositions: number;     // Max concurrent positions
  maxDailyTrades: number;       // Max trades per day
  maxPortfolioRisk: number;     // Max % of portfolio at risk
  minLiquidity: number;         // Min liquidity in USD
  maxSlippage: number;          // Max acceptable slippage %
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
    // Reset daily counter if new day
    const today = new Date().toISOString().split('T')[0];
    if (today !== this.lastTradeDate) {
      this.dailyTrades = 0;
      this.lastTradeDate = today;
    }
    
    // Check daily trade limit
    if (this.dailyTrades >= this.config.maxDailyTrades) {
      console.log('[Risk] Daily trade limit reached');
      return false;
    }
    
    // Check max open positions
    if (this.positions.size >= this.config.maxOpenPositions) {
      console.log('[Risk] Max open positions reached');
      return false;
    }
    
    // Check if already have position in this token
    if (this.positions.has(tokenAddress)) {
      console.log('[Risk] Already have position in this token');
      return false;
    }
    
    // Require minimum confidence
    if (confidence < 0.6) {
      console.log('[Risk] Confidence too low');
      return false;
    }
    
    return true;
  }
  
  /**
   * Calculate position size based on confidence
   */
  calculatePositionSize(confidence: number): number {
    // Base size scaled by confidence
    const baseSize = this.config.maxPositionSize * 0.5;
    const confidenceMultiplier = 0.5 + (confidence * 0.5);
    
    let size = baseSize * confidenceMultiplier;
    
    // Cap at max position size
    size = Math.min(size, this.config.maxPositionSize);
    
    // Round to 4 decimals
    return Math.round(size * 10000) / 10000;
  }
  
  /**
   * Record a new position
   */
  recordEntry(
    tokenAddress: string, 
    amount: number,
    entryPrice: number = 0,
    stopLossPercent: number = 15,
    takeProfitPercent: number = 50
  ): void {
    const position: Position = {
      tokenAddress,
      entryPrice,
      amount,
      entryTime: new Date(),
      stopLoss: entryPrice * (1 - stopLossPercent / 100),
      takeProfit: entryPrice * (1 + takeProfitPercent / 100),
    };
    
    this.positions.set(tokenAddress, position);
    this.dailyTrades++;
    
    console.log(`[Risk] Position opened: ${tokenAddress.slice(0, 8)}... | ${amount} SOL`);
  }
  
  /**
   * Record position exit
   */
  recordExit(tokenAddress: string, reason: 'STOP_LOSS' | 'TAKE_PROFIT' | 'MANUAL'): void {
    const position = this.positions.get(tokenAddress);
    if (!position) return;
    
    this.positions.delete(tokenAddress);
    console.log(`[Risk] Position closed: ${tokenAddress.slice(0, 8)}... | Reason: ${reason}`);
  }
  
  /**
   * Get all open positions
   */
  getOpenPositions(): Position[] {
    return Array.from(this.positions.values());
  }
  
  /**
   * Get current portfolio exposure
   */
  getExposure(): { totalSol: number; positionCount: number } {
    let totalSol = 0;
    for (const position of this.positions.values()) {
      totalSol += position.amount;
    }
    return {
      totalSol,
      positionCount: this.positions.size,
    };
  }
  
  /**
   * Check if token has sufficient liquidity
   */
  async checkLiquidity(tokenAddress: string, liquidityUsd: number): Promise<boolean> {
    if (liquidityUsd < this.config.minLiquidity) {
      console.log(`[Risk] Liquidity too low: $${liquidityUsd} < $${this.config.minLiquidity}`);
      return false;
    }
    return true;
  }
  
  /**
   * Get risk summary
   */
  getSummary(): object {
    const exposure = this.getExposure();
    return {
      openPositions: exposure.positionCount,
      totalExposure: exposure.totalSol,
      dailyTradesUsed: this.dailyTrades,
      dailyTradesRemaining: this.config.maxDailyTrades - this.dailyTrades,
      maxPositionSize: this.config.maxPositionSize,
    };
  }
}
