/**
 * Sentiment Analysis Module
 * Analyzes social media sentiment for tokens
 */

import { TwitterApi } from 'twitter-api-v2';

interface SentimentResult {
  token: string;
  score: number; // -1 to 1
  confidence: number; // 0 to 1
  mentions: number;
  positiveCount: number;
  negativeCount: number;
  neutralCount: number;
  trending: boolean;
  timestamp: Date;
}

// Sentiment keywords
const POSITIVE_KEYWORDS = [
  'moon', 'pump', 'bullish', 'buy', 'long', 'lfg', 'gem', 'alpha',
  'undervalued', 'accumulate', 'breakout', '100x', '1000x', 'send it',
  'bags', 'loading', 'early', 'conviction', 'strong', 'hold'
];

const NEGATIVE_KEYWORDS = [
  'dump', 'sell', 'short', 'bearish', 'rug', 'scam', 'dead', 'rekt',
  'overvalued', 'exit', 'crash', 'ponzi', 'fade', 'avoid', 'red flag',
  'honeypot', 'jeet', 'paper hands'
];

export class SentimentAnalyzer {
  private twitter: TwitterApi | null = null;
  
  constructor(bearerToken?: string) {
    if (bearerToken) {
      this.twitter = new TwitterApi(bearerToken);
    }
  }
  
  /**
   * Analyze sentiment for a token from Twitter
   */
  async analyzeToken(token: string, hours: number = 24): Promise<SentimentResult> {
    const mentions = await this.fetchMentions(token, hours);
    
    let positiveCount = 0;
    let negativeCount = 0;
    let neutralCount = 0;
    
    for (const text of mentions) {
      const sentiment = this.analyzeTweet(text);
      if (sentiment > 0.2) positiveCount++;
      else if (sentiment < -0.2) negativeCount++;
      else neutralCount++;
    }
    
    const total = mentions.length || 1;
    const score = (positiveCount - negativeCount) / total;
    
    // Confidence based on sample size
    const confidence = Math.min(1, mentions.length / 100);
    
    // Trending if high mention count with positive sentiment
    const trending = mentions.length > 50 && score > 0.3;
    
    return {
      token,
      score,
      confidence,
      mentions: mentions.length,
      positiveCount,
      negativeCount,
      neutralCount,
      trending,
      timestamp: new Date(),
    };
  }
  
  /**
   * Fetch recent mentions from Twitter
   */
  private async fetchMentions(token: string, hours: number): Promise<string[]> {
    if (!this.twitter) {
      console.warn('Twitter not configured, using mock data');
      return this.getMockMentions();
    }
    
    try {
      const startTime = new Date(Date.now() - hours * 60 * 60 * 1000);
      
      const tweets = await this.twitter.v2.search(`$${token} -is:retweet lang:en`, {
        'tweet.fields': ['created_at', 'public_metrics'],
        max_results: 100,
        start_time: startTime.toISOString(),
      });
      
      return tweets.data?.data?.map(t => t.text) || [];
    } catch (error) {
      console.error('Twitter fetch error:', error);
      return [];
    }
  }
  
  /**
   * Analyze individual tweet sentiment
   */
  private analyzeTweet(text: string): number {
    const lower = text.toLowerCase();
    
    let score = 0;
    let matches = 0;
    
    for (const keyword of POSITIVE_KEYWORDS) {
      if (lower.includes(keyword)) {
        score += 1;
        matches++;
      }
    }
    
    for (const keyword of NEGATIVE_KEYWORDS) {
      if (lower.includes(keyword)) {
        score -= 1;
        matches++;
      }
    }
    
    // Emoji analysis
    if (text.includes('🚀')) score += 0.5;
    if (text.includes('💎')) score += 0.3;
    if (text.includes('🔥')) score += 0.3;
    if (text.includes('📈')) score += 0.3;
    if (text.includes('📉')) score -= 0.3;
    if (text.includes('💀')) score -= 0.3;
    if (text.includes('🗑️')) score -= 0.5;
    
    // Normalize to -1 to 1
    if (matches === 0) return 0;
    return Math.max(-1, Math.min(1, score / Math.max(matches, 3)));
  }
  
  /**
   * Mock data for testing
   */
  private getMockMentions(): string[] {
    return [
      '$TOKEN looking bullish af 🚀',
      'just aped into $TOKEN lfg',
      '$TOKEN might be the next 100x gem',
      'idk about $TOKEN, seems risky',
      '$TOKEN chart looking strong 📈',
    ];
  }
  
  /**
   * Alias used by main loop — returns normalized 0–1 score
   */
  async analyze(tokenAddress: string): Promise<number> {
    const result = await this.analyzeToken(tokenAddress);
    // Convert -1..1 score → 0..1
    return (result.score + 1) / 2;
  }

  /**
   * Get trending tokens from recent activity
   */
  async getTrendingTokens(): Promise<string[]> {
    return [];
  }
}

export const sentimentAnalyzer = new SentimentAnalyzer(process.env.TWITTER_BEARER_TOKEN);
