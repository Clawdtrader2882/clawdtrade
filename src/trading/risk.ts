/**
 * Risk Manager — Dynamic Mode
 *
 * SL, TP, and position size all calculated per-trade based on:
 *   - Volatility (ATR-based)
 *   - Pool liquidity depth
 *   - Signal confidence score
 *   - Current portfolio exposure
 *
 * No fixed daily trade limit — quality controls quantity.
 */

export interface MarketContext {
  liquidityUsd:   number;   // Current pool liquidity in USD
  volatilityPct:  number;   // Recent price volatility % (ATR-derived)
  confidence:     number;   // Signal confidence 0–1
  momentumScore:  number;   // Momentum score 0–1 (higher = stronger trend)
}

interface DynamicLevels {
  positionSizeSol: number;
  stopLossPct:     number;
  takeProfitPct:   number;
  stopLossPrice:   number;
  takeProfitPrice: number;
}

interface RiskConfig {
  positionSize:  { min: number; max: number; maxPortfolioRisk: number };
  stopLoss:      { base: number; min: number; max: number };
  takeProfit:    { base: number; min: number; max: number };
  maxOpenPositions: number;
  minLiquidity:  number;
  maxSlippage:   number;
}

interface Position {
  tokenAddress:    string;
  entryPrice:      number;
  amount:          number;
  entryTime:       Date;
  stopLossPrice:   number;
  takeProfitPrice: number;
  stopLossPct:     number;
  takeProfitPct:   number;
}

export class RiskManager {
  private config: RiskConfig;
  private positions: Map<string, Position> = new Map();

  constructor(config: RiskConfig) {
    this.config = config;
  }

  // ─── Dynamic Calculation ──────────────────────────────────────────────────

  /**
   * Calculate SL, TP, and position size for a given market context.
   *
   * Position size:
   *   Base = maxPortfolioRisk % of remaining capital
   *   Scale up with confidence and liquidity, down with volatility.
   *   Hard cap at config.positionSize.max.
   *
   * Stop Loss:
   *   Base SL × volatility multiplier.
   *   High volatility → wider SL (don't get shaken out).
   *   Low volatility  → tighter SL (cleaner exit).
   *
   * Take Profit:
   *   Base TP × confidence × momentum.
   *   Strong signal + strong momentum → hold for bigger move.
   *   Weak signal → take profit sooner.
   */
  calculateLevels(ctx: MarketContext, entryPrice: number, portfolioSol: number): DynamicLevels {
    const { confidence, volatilityPct, liquidityUsd, momentumScore } = ctx;

    // ── Position size ────────────────────────────────────────────────────────
    // Base: what % of portfolio we're willing to risk this trade
    const portfolioRiskSol = portfolioSol * this.config.positionSize.maxPortfolioRisk;

    // Confidence multiplier: 0.6 → 0.5×, 1.0 → 1.0×
    const confMult = 0.5 + (confidence - 0.5);

    // Liquidity multiplier: scale 0.5–1.5× based on pool depth vs floor
    const liqRatio  = Math.min(liquidityUsd / (this.config.minLiquidity * 10), 1);
    const liqMult   = 0.5 + liqRatio;

    // Volatility penalty: high vol → smaller size (more risk per trade)
    const volPenalty = Math.max(0.5, 1 - volatilityPct / 200);

    let size = portfolioRiskSol * confMult * liqMult * volPenalty;
    size = Math.max(this.config.positionSize.min, Math.min(size, this.config.positionSize.max));
    const positionSizeSol = Math.round(size * 10000) / 10000;

    // ── Stop Loss ────────────────────────────────────────────────────────────
    // Wide when volatile (survive shakeout), tight when calm
    const volMultiplier = 1 + (volatilityPct / 100);
    let slPct = this.config.stopLoss.base * volMultiplier;
    slPct = Math.max(this.config.stopLoss.min, Math.min(slPct, this.config.stopLoss.max));
    slPct = Math.round(slPct * 10) / 10;

    // ── Take Profit ──────────────────────────────────────────────────────────
    // Strong momentum + high confidence → ride for bigger move
    const tpMult = confidence * (1 + momentumScore);
    let tpPct = this.config.takeProfit.base * tpMult;
    tpPct = Math.max(this.config.takeProfit.min, Math.min(tpPct, this.config.takeProfit.max));
    tpPct = Math.round(tpPct * 10) / 10;

    return {
      positionSizeSol,
      stopLossPct:     slPct,
      takeProfitPct:   tpPct,
      stopLossPrice:   entryPrice * (1 - slPct / 100),
      takeProfitPrice: entryPrice * (1 + tpPct / 100),
    };
  }

  // ─── Entry / Exit guards ──────────────────────────────────────────────────

  canEnter(tokenAddress: string, confidence: number): boolean {
    if (this.positions.size >= this.config.maxOpenPositions) {
      console.log('[Risk] Max open positions reached');
      return false;
    }
    if (this.positions.has(tokenAddress)) {
      console.log('[Risk] Already in this token');
      return false;
    }
    if (confidence < 0.6) {
      console.log(`[Risk] Confidence too low: ${(confidence * 100).toFixed(1)}%`);
      return false;
    }
    return true;
  }

  async checkLiquidity(liquidityUsd: number): Promise<boolean> {
    if (liquidityUsd < this.config.minLiquidity) {
      console.log(`[Risk] Liquidity too low: $${liquidityUsd.toLocaleString()}`);
      return false;
    }
    return true;
  }

  recordEntry(tokenAddress: string, levels: DynamicLevels, entryPrice: number): void {
    this.positions.set(tokenAddress, {
      tokenAddress,
      entryPrice,
      amount:          levels.positionSizeSol,
      entryTime:       new Date(),
      stopLossPrice:   levels.stopLossPrice,
      takeProfitPrice: levels.takeProfitPrice,
      stopLossPct:     levels.stopLossPct,
      takeProfitPct:   levels.takeProfitPct,
    });

    console.log(
      `[Risk] Entry: ${tokenAddress.slice(0, 8)}... | ` +
      `${levels.positionSizeSol} SOL | ` +
      `SL: -${levels.stopLossPct}% | TP: +${levels.takeProfitPct}%`
    );
  }

  recordExit(tokenAddress: string, reason: 'STOP_LOSS' | 'TAKE_PROFIT' | 'MANUAL'): void {
    if (!this.positions.has(tokenAddress)) return;
    this.positions.delete(tokenAddress);
    console.log(`[Risk] Exit: ${tokenAddress.slice(0, 8)}... | ${reason}`);
  }

  // ─── State ────────────────────────────────────────────────────────────────

  getOpenPositions(): Position[] {
    return Array.from(this.positions.values());
  }

  getExposure(): { totalSol: number; positionCount: number } {
    let totalSol = 0;
    for (const p of this.positions.values()) totalSol += p.amount;
    return { totalSol, positionCount: this.positions.size };
  }

  getSummary() {
    const { totalSol, positionCount } = this.getExposure();
    return {
      openPositions:    positionCount,
      totalExposureSol: totalSol,
      maxPositions:     this.config.maxOpenPositions,
      slRange:          `${this.config.stopLoss.min}–${this.config.stopLoss.max}%`,
      tpRange:          `${this.config.takeProfit.min}–${this.config.takeProfit.max}%`,
      positionRange:    `${this.config.positionSize.min}–${this.config.positionSize.max} SOL`,
    };
  }
}
