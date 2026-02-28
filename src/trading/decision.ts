/**
 * Decision Engine
 * 
 * Combines multiple analysis signals into a single trading decision.
 * Uses weighted scoring and confidence thresholds.
 */

interface SignalWeights {
  sentiment: number;
  onchain: number;
  technical: number;
}

interface AnalysisInputs {
  sentiment: number;  // -1 to 1
  onchain: number;    // 0 to 1
  technical: number;  // -1 to 1
}

interface Decision {
  action: 'BUY' | 'SELL' | 'HOLD';
  confidence: number;
  reasoning: string[];
}

export class DecisionEngine {
  private weights: SignalWeights;
  
  constructor(weights: SignalWeights) {
    this.weights = this.normalizeWeights(weights);
  }
  
  /**
   * Normalize weights to sum to 1
   */
  private normalizeWeights(weights: SignalWeights): SignalWeights {
    const total = weights.sentiment + weights.onchain + weights.technical;
    return {
      sentiment: weights.sentiment / total,
      onchain: weights.onchain / total,
      technical: weights.technical / total,
    };
  }
  
  /**
   * Evaluate signals and produce trading decision
   */
  evaluate(inputs: AnalysisInputs): Decision {
    const reasoning: string[] = [];
    
    // Calculate weighted score
    const weightedScore = 
      (inputs.sentiment * this.weights.sentiment) +
      (inputs.onchain * this.weights.onchain) +
      (inputs.technical * this.weights.technical);
    
    // Build reasoning
    if (inputs.sentiment > 0.3) {
      reasoning.push(`Strong positive sentiment (${(inputs.sentiment * 100).toFixed(0)}%)`);
    } else if (inputs.sentiment < -0.3) {
      reasoning.push(`Negative sentiment (${(inputs.sentiment * 100).toFixed(0)}%)`);
    }
    
    if (inputs.onchain > 0.7) {
      reasoning.push(`Bullish on-chain metrics (${(inputs.onchain * 100).toFixed(0)}%)`);
    } else if (inputs.onchain < 0.3) {
      reasoning.push(`Weak on-chain metrics (${(inputs.onchain * 100).toFixed(0)}%)`);
    }
    
    if (inputs.technical > 0.3) {
      reasoning.push(`Technical breakout signal (${(inputs.technical * 100).toFixed(0)}%)`);
    } else if (inputs.technical < -0.3) {
      reasoning.push(`Technical breakdown (${(inputs.technical * 100).toFixed(0)}%)`);
    }
    
    // Determine action and confidence
    let action: 'BUY' | 'SELL' | 'HOLD';
    let confidence: number;
    
    if (weightedScore > 0.5) {
      action = 'BUY';
      confidence = Math.min(1, weightedScore);
      reasoning.push(`Combined score: ${(weightedScore * 100).toFixed(0)}% → BUY`);
    } else if (weightedScore < -0.3) {
      action = 'SELL';
      confidence = Math.min(1, Math.abs(weightedScore));
      reasoning.push(`Combined score: ${(weightedScore * 100).toFixed(0)}% → SELL`);
    } else {
      action = 'HOLD';
      confidence = 1 - Math.abs(weightedScore);
      reasoning.push(`Combined score: ${(weightedScore * 100).toFixed(0)}% → HOLD`);
    }
    
    // Reduce confidence if signals conflict
    const signalAgreement = this.calculateSignalAgreement(inputs);
    if (signalAgreement < 0.5) {
      confidence *= 0.7;
      reasoning.push(`Signals conflicting, reducing confidence`);
    }
    
    return { action, confidence, reasoning };
  }
  
  /**
   * Calculate how much signals agree with each other
   */
  private calculateSignalAgreement(inputs: AnalysisInputs): number {
    const signs = [
      Math.sign(inputs.sentiment),
      inputs.onchain > 0.5 ? 1 : -1,
      Math.sign(inputs.technical),
    ];
    
    const positives = signs.filter(s => s > 0).length;
    const negatives = signs.filter(s => s < 0).length;
    
    // Agreement is high when most signals point same direction
    return Math.max(positives, negatives) / 3;
  }
  
  /**
   * Explain the decision in human-readable format
   */
  explainDecision(decision: Decision): string {
    let explanation = `Decision: ${decision.action} (${(decision.confidence * 100).toFixed(0)}% confidence)\n\n`;
    explanation += 'Reasoning:\n';
    decision.reasoning.forEach((reason, i) => {
      explanation += `${i + 1}. ${reason}\n`;
    });
    return explanation;
  }
}
