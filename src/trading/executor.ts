/**
 * Trade Executor
 * 
 * Executes trades on Solana via Jupiter aggregator.
 * Handles transaction building, signing, and confirmation.
 */

import { Connection, Keypair, PublicKey, Transaction } from '@solana/web3.js';
import { config } from '../config';

const SOL_MINT = 'So11111111111111111111111111111111111111112';
const JUPITER_API = 'https://quote-api.jup.ag/v6';

interface SwapQuote {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  priceImpactPct: number;
  routePlan: any[];
}

interface TradeResult {
  success: boolean;
  txHash?: string;
  inputAmount?: number;
  outputAmount?: number;
  priceImpact?: number;
  error?: string;
}

export class TradeExecutor {
  private connection: Connection;
  private wallet: Keypair | null = null;
  
  constructor(privateKey?: string) {
    this.connection = new Connection(config.solana.rpcUrl, 'confirmed');
    
    if (privateKey) {
      try {
        const decoded = Buffer.from(privateKey, 'base64');
        this.wallet = Keypair.fromSecretKey(decoded);
        console.log(`[Executor] Wallet loaded: ${this.wallet.publicKey.toBase58().slice(0, 8)}...`);
      } catch (error) {
        console.error('[Executor] Failed to load wallet:', error);
      }
    }
  }
  
  /**
   * Buy tokens with SOL
   */
  async buy(tokenAddress: string, solAmount: number): Promise<TradeResult> {
    if (!this.wallet) {
      return { success: false, error: 'Wallet not configured' };
    }
    
    if (!config.trading.enabled) {
      console.log(`[Executor] DRY RUN: Would buy ${solAmount} SOL of ${tokenAddress}`);
      return { success: true, txHash: 'dry-run-' + Date.now() };
    }
    
    try {
      // Get quote from Jupiter
      const quote = await this.getQuote(
        SOL_MINT,
        tokenAddress,
        Math.floor(solAmount * 1e9) // Convert to lamports
      );
      
      if (!quote) {
        return { success: false, error: 'Failed to get quote' };
      }
      
      // Check price impact
      if (quote.priceImpactPct > config.trading.maxSlippage) {
        return { 
          success: false, 
          error: `Price impact too high: ${quote.priceImpactPct}%` 
        };
      }
      
      // Execute swap
      const txHash = await this.executeSwap(quote);
      
      return {
        success: true,
        txHash,
        inputAmount: solAmount,
        outputAmount: parseInt(quote.outAmount),
        priceImpact: quote.priceImpactPct,
      };
      
    } catch (error: any) {
      console.error('[Executor] Buy failed:', error);
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Sell tokens for SOL
   */
  async sell(tokenAddress: string, tokenAmount: number): Promise<TradeResult> {
    if (!this.wallet) {
      return { success: false, error: 'Wallet not configured' };
    }
    
    if (!config.trading.enabled) {
      console.log(`[Executor] DRY RUN: Would sell ${tokenAmount} of ${tokenAddress}`);
      return { success: true, txHash: 'dry-run-' + Date.now() };
    }
    
    try {
      // Get quote from Jupiter
      const quote = await this.getQuote(
        tokenAddress,
        SOL_MINT,
        Math.floor(tokenAmount)
      );
      
      if (!quote) {
        return { success: false, error: 'Failed to get quote' };
      }
      
      // Execute swap
      const txHash = await this.executeSwap(quote);
      
      return {
        success: true,
        txHash,
        inputAmount: tokenAmount,
        outputAmount: parseInt(quote.outAmount) / 1e9, // Convert from lamports
        priceImpact: quote.priceImpactPct,
      };
      
    } catch (error: any) {
      console.error('[Executor] Sell failed:', error);
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Get swap quote from Jupiter
   */
  private async getQuote(
    inputMint: string,
    outputMint: string,
    amount: number
  ): Promise<SwapQuote | null> {
    try {
      const params = new URLSearchParams({
        inputMint,
        outputMint,
        amount: amount.toString(),
        slippageBps: (config.trading.maxSlippage * 100).toString(),
      });
      
      const response = await fetch(`${JUPITER_API}/quote?${params}`);
      
      if (!response.ok) {
        throw new Error(`Quote API error: ${response.status}`);
      }
      
      return await response.json() as SwapQuote;
      
    } catch (error) {
      console.error('[Executor] Quote failed:', error);
      return null;
    }
  }
  
  /**
   * Execute swap transaction
   */
  private async executeSwap(quote: SwapQuote): Promise<string> {
    if (!this.wallet) throw new Error('Wallet not configured');
    
    // Get serialized transaction from Jupiter
    const swapResponse = await fetch(`${JUPITER_API}/swap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quoteResponse: quote,
        userPublicKey: this.wallet.publicKey.toBase58(),
        wrapAndUnwrapSol: true,
      }),
    });
    
    if (!swapResponse.ok) {
      throw new Error(`Swap API error: ${swapResponse.status}`);
    }
    
    const { swapTransaction } = await swapResponse.json() as { swapTransaction: string };
    
    // Deserialize and sign
    const txBuffer = Buffer.from(swapTransaction, 'base64');
    const transaction = Transaction.from(txBuffer);
    transaction.sign(this.wallet);
    
    // Send transaction
    const txHash = await this.connection.sendRawTransaction(
      transaction.serialize(),
      { skipPreflight: true }
    );
    
    // Wait for confirmation
    await this.connection.confirmTransaction(txHash, 'confirmed');
    
    console.log(`[Executor] Transaction confirmed: ${txHash}`);
    return txHash;
  }
  
  /**
   * Get wallet balance
   */
  async getBalance(): Promise<number> {
    if (!this.wallet) return 0;
    
    const balance = await this.connection.getBalance(this.wallet.publicKey);
    return balance / 1e9;
  }
  
  /**
   * Get token balance
   */
  async getTokenBalance(tokenAddress: string): Promise<number> {
    if (!this.wallet) return 0;
    
    // Would fetch token account balance
    return 0;
  }
}
