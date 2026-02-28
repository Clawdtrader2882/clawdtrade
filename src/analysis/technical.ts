/**
 * Technical Analysis Module
 * 
 * Calculates technical indicators from price/volume data.
 * Signals based on momentum, trend, and volume patterns.
 */

interface PriceData {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface TechnicalSignals {
  rsi: number;
  macdSignal: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  volumeTrend: 'INCREASING' | 'DECREASING' | 'STABLE';
  pricePosition: 'ABOVE_MA' | 'BELOW_MA' | 'AT_MA';
  support: number;
  resistance: number;
}

export class TechnicalAnalyzer {
  private priceCache: Map<string, PriceData[]> = new Map();
  
  /**
   * Analyze token and return technical score (-1 to 1)
   */
  async analyze(tokenAddress: string): Promise<number> {
    const prices = await this.fetchPriceData(tokenAddress);
    if (prices.length < 20) {
      return 0; // Not enough data
    }
    
    const signals = this.calculateSignals(prices);
    return this.scoreSignals(signals);
  }
  
  /**
   * Fetch price data from DEX
   */
  private async fetchPriceData(tokenAddress: string): Promise<PriceData[]> {
    // Check cache first
    const cached = this.priceCache.get(tokenAddress);
    if (cached && cached.length > 0) {
      const lastUpdate = cached[cached.length - 1].timestamp;
      if (Date.now() - lastUpdate < 60000) {
        return cached;
      }
    }
    
    // Fetch from Birdeye or similar API
    try {
      // This would call actual API in production
      const prices = await this.mockPriceData();
      this.priceCache.set(tokenAddress, prices);
      return prices;
    } catch (error) {
      console.error('[Technical] Failed to fetch price data:', error);
      return [];
    }
  }
  
  /**
   * Calculate all technical signals
   */
  private calculateSignals(prices: PriceData[]): TechnicalSignals {
    const closes = prices.map(p => p.close);
    const volumes = prices.map(p => p.volume);
    
    return {
      rsi: this.calculateRSI(closes, 14),
      macdSignal: this.calculateMACD(closes),
      volumeTrend: this.analyzeVolumeTrend(volumes),
      pricePosition: this.getPricePosition(closes),
      support: this.findSupport(prices),
      resistance: this.findResistance(prices),
    };
  }
  
  /**
   * Calculate RSI (Relative Strength Index)
   */
  private calculateRSI(prices: number[], period: number): number {
    if (prices.length < period + 1) return 50;
    
    let gains = 0;
    let losses = 0;
    
    for (let i = prices.length - period; i < prices.length; i++) {
      const change = prices[i] - prices[i - 1];
      if (change > 0) gains += change;
      else losses += Math.abs(change);
    }
    
    const avgGain = gains / period;
    const avgLoss = losses / period;
    
    if (avgLoss === 0) return 100;
    
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }
  
  /**
   * Calculate MACD signal
   */
  private calculateMACD(prices: number[]): 'BULLISH' | 'BEARISH' | 'NEUTRAL' {
    const ema12 = this.calculateEMA(prices, 12);
    const ema26 = this.calculateEMA(prices, 26);
    
    const macd = ema12 - ema26;
    const signal = this.calculateEMA([...prices.slice(0, -9), macd], 9);
    
    if (macd > signal * 1.05) return 'BULLISH';
    if (macd < signal * 0.95) return 'BEARISH';
    return 'NEUTRAL';
  }
  
  /**
   * Calculate Exponential Moving Average
   */
  private calculateEMA(prices: number[], period: number): number {
    if (prices.length < period) return prices[prices.length - 1];
    
    const multiplier = 2 / (period + 1);
    let ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;
    
    for (let i = period; i < prices.length; i++) {
      ema = (prices[i] - ema) * multiplier + ema;
    }
    
    return ema;
  }
  
  /**
   * Analyze volume trend
   */
  private analyzeVolumeTrend(volumes: number[]): 'INCREASING' | 'DECREASING' | 'STABLE' {
    const recent = volumes.slice(-5);
    const previous = volumes.slice(-10, -5);
    
    const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
    const previousAvg = previous.reduce((a, b) => a + b, 0) / previous.length;
    
    const change = (recentAvg - previousAvg) / previousAvg;
    
    if (change > 0.2) return 'INCREASING';
    if (change < -0.2) return 'DECREASING';
    return 'STABLE';
  }
  
  /**
   * Get price position relative to moving average
   */
  private getPricePosition(prices: number[]): 'ABOVE_MA' | 'BELOW_MA' | 'AT_MA' {
    const currentPrice = prices[prices.length - 1];
    const ma20 = prices.slice(-20).reduce((a, b) => a + b, 0) / 20;
    
    const diff = (currentPrice - ma20) / ma20;
    
    if (diff > 0.05) return 'ABOVE_MA';
    if (diff < -0.05) return 'BELOW_MA';
    return 'AT_MA';
  }
  
  /**
   * Find support level
   */
  private findSupport(prices: PriceData[]): number {
    const lows = prices.slice(-20).map(p => p.low);
    return Math.min(...lows);
  }
  
  /**
   * Find resistance level
   */
  private findResistance(prices: PriceData[]): number {
    const highs = prices.slice(-20).map(p => p.high);
    return Math.max(...highs);
  }
  
  /**
   * Convert signals to score (-1 to 1)
   */
  private scoreSignals(signals: TechnicalSignals): number {
    let score = 0;
    
    // RSI scoring
    if (signals.rsi < 30) score += 0.3;      // Oversold = bullish
    else if (signals.rsi > 70) score -= 0.3; // Overbought = bearish
    
    // MACD scoring
    if (signals.macdSignal === 'BULLISH') score += 0.3;
    else if (signals.macdSignal === 'BEARISH') score -= 0.3;
    
    // Volume scoring
    if (signals.volumeTrend === 'INCREASING') score += 0.2;
    else if (signals.volumeTrend === 'DECREASING') score -= 0.1;
    
    // Price position scoring
    if (signals.pricePosition === 'ABOVE_MA') score += 0.2;
    else if (signals.pricePosition === 'BELOW_MA') score -= 0.2;
    
    return Math.max(-1, Math.min(1, score));
  }
  
  /**
   * Mock price data for testing
   */
  private async mockPriceData(): Promise<PriceData[]> {
    const data: PriceData[] = [];
    let price = 0.0001;
    
    for (let i = 0; i < 50; i++) {
      const change = (Math.random() - 0.48) * 0.1;
      price *= (1 + change);
      
      data.push({
        timestamp: Date.now() - (50 - i) * 60000,
        open: price * 0.99,
        high: price * 1.02,
        low: price * 0.98,
        close: price,
        volume: Math.random() * 100000,
      });
    }
    
    return data;
  }
}
