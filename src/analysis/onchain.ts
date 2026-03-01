/**
 * On-Chain Analysis Module
 * Analyzes Solana blockchain data for trading signals
 */

import { Connection, PublicKey } from '@solana/web3.js';

interface OnChainMetrics {
  token: string;
  tokenAddress: string;
  
  // Liquidity
  liquidityUsd: number;
  liquidityChange24h: number;
  
  // Holders
  holderCount: number;
  holderChange24h: number;
  top10HoldersPercent: number;
  
  // Whale Activity
  whaleTransactions24h: number;
  whaleBuyVolume: number;
  whaleSellVolume: number;
  whaleNetFlow: number;
  
  // Volume
  volume24h: number;
  volumeChange: number;
  buyVsSellRatio: number;
  
  // Risk Metrics
  rugPullRisk: 'LOW' | 'MEDIUM' | 'HIGH';
  mintAuthority: boolean;
  freezeAuthority: boolean;
  
  timestamp: Date;
}

interface OnChainSignal {
  score: number; // 0 to 1
  confidence: number;
  signals: string[];
  warnings: string[];
}

export class OnChainAnalyzer {
  private connection: Connection;
  private whaleThreshold: number;
  
  constructor(rpcUrl?: string, whaleThresholdSol: number = 100) {
    this.connection = new Connection(
      rpcUrl || 'https://api.mainnet-beta.solana.com',
      'confirmed'
    );
    this.whaleThreshold = whaleThresholdSol;
  }
  
  /**
   * Get comprehensive on-chain metrics for a token
   */
  async getMetrics(tokenAddress: string): Promise<OnChainMetrics> {
    const [
      liquidity,
      holders,
      whales,
      volume,
      risk
    ] = await Promise.all([
      this.getLiquidityMetrics(tokenAddress),
      this.getHolderMetrics(tokenAddress),
      this.getWhaleActivity(tokenAddress),
      this.getVolumeMetrics(tokenAddress),
      this.getRiskMetrics(tokenAddress),
    ]);
    
    return {
      token: '', // Would resolve from mint
      tokenAddress,
      ...liquidity,
      ...holders,
      ...whales,
      ...volume,
      ...risk,
      timestamp: new Date(),
    };
  }
  
  /**
   * Generate trading signal from on-chain data
   */
  async generateSignal(tokenAddress: string): Promise<OnChainSignal> {
    const metrics = await this.getMetrics(tokenAddress);
    
    let score = 0.5; // Start neutral
    const signals: string[] = [];
    const warnings: string[] = [];
    
    // Liquidity analysis
    if (metrics.liquidityUsd < 50000) {
      warnings.push('Low liquidity (<$50k)');
      score -= 0.2;
    } else if (metrics.liquidityUsd > 500000) {
      signals.push('Strong liquidity (>$500k)');
      score += 0.1;
    }
    
    if (metrics.liquidityChange24h > 20) {
      signals.push(`Liquidity growing (+${metrics.liquidityChange24h.toFixed(1)}%)`);
      score += 0.1;
    } else if (metrics.liquidityChange24h < -20) {
      warnings.push(`Liquidity declining (${metrics.liquidityChange24h.toFixed(1)}%)`);
      score -= 0.15;
    }
    
    // Holder analysis
    if (metrics.top10HoldersPercent > 80) {
      warnings.push('Top 10 holders own >80%');
      score -= 0.2;
    } else if (metrics.top10HoldersPercent < 40) {
      signals.push('Well distributed (<40% top 10)');
      score += 0.1;
    }
    
    if (metrics.holderChange24h > 10) {
      signals.push(`Holder count growing (+${metrics.holderChange24h.toFixed(1)}%)`);
      score += 0.1;
    }
    
    // Whale activity
    if (metrics.whaleNetFlow > 0) {
      signals.push('Whales accumulating');
      score += 0.15;
    } else if (metrics.whaleNetFlow < 0) {
      warnings.push('Whales distributing');
      score -= 0.15;
    }
    
    // Volume analysis
    if (metrics.buyVsSellRatio > 1.5) {
      signals.push('Strong buy pressure');
      score += 0.1;
    } else if (metrics.buyVsSellRatio < 0.67) {
      warnings.push('Strong sell pressure');
      score -= 0.1;
    }
    
    // Risk check
    if (metrics.rugPullRisk === 'HIGH') {
      warnings.push('HIGH RUG RISK');
      score -= 0.3;
    } else if (metrics.rugPullRisk === 'MEDIUM') {
      warnings.push('Medium rug risk');
      score -= 0.1;
    }
    
    if (metrics.mintAuthority) {
      warnings.push('Mint authority not renounced');
      score -= 0.1;
    }
    
    // Clamp score
    score = Math.max(0, Math.min(1, score));
    
    // Confidence based on data quality
    const confidence = metrics.liquidityUsd > 10000 ? 0.8 : 0.4;
    
    return {
      score,
      confidence,
      signals,
      warnings,
    };
  }
  
  /**
   * Get liquidity metrics from DEX pools
   */
  private async getLiquidityMetrics(tokenAddress: string) {
    // Would fetch from Raydium/Orca pools
    return {
      liquidityUsd: 0,
      liquidityChange24h: 0,
    };
  }
  
  /**
   * Get holder distribution metrics
   */
  private async getHolderMetrics(tokenAddress: string) {
    // Would fetch token accounts and analyze distribution
    return {
      holderCount: 0,
      holderChange24h: 0,
      top10HoldersPercent: 0,
    };
  }
  
  /**
   * Track whale wallet activity
   */
  private async getWhaleActivity(tokenAddress: string) {
    // Would monitor large transactions
    return {
      whaleTransactions24h: 0,
      whaleBuyVolume: 0,
      whaleSellVolume: 0,
      whaleNetFlow: 0,
    };
  }
  
  /**
   * Get trading volume metrics
   */
  private async getVolumeMetrics(tokenAddress: string) {
    // Would aggregate from DEX trades
    return {
      volume24h: 0,
      volumeChange: 0,
      buyVsSellRatio: 1,
    };
  }
  
  /**
   * Assess rug pull risk
   */
  private async getRiskMetrics(tokenAddress: string) {
    return {
      rugPullRisk: 'LOW' as const,
      mintAuthority: false,
      freezeAuthority: false,
    };
  }

  /**
   * Alias used by main loop — returns normalized 0–1 score
   */
  async analyze(tokenAddress: string): Promise<number> {
    const signal = await this.generateSignal(tokenAddress);
    return signal.score;
  }

  /**
   * Get current token price in SOL (used for position management)
   */
  async getCurrentPrice(tokenAddress: string): Promise<number> {
    // In production: fetch from Raydium/Orca pool or Jupiter price API
    try {
      const res = await fetch(
        `https://price.jup.ag/v6/price?ids=${tokenAddress}`
      );
      if (!res.ok) return 0;
      const json = await res.json() as { data?: Record<string, { price?: number }> };
      return json.data?.[tokenAddress]?.price ?? 0;
    } catch {
      return 0;
    }
  }
}

export const onChainAnalyzer = new OnChainAnalyzer(
  process.env.SOLANA_RPC_URL,
  parseFloat(process.env.WHALE_THRESHOLD_SOL || '100')
);
