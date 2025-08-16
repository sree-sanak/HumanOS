import { parseUnits } from 'viem';

// Contract interaction constants
export const STAKE_AMOUNTS = {
  VIDEO_SUBMISSION: parseUnits('10', 18), // 10 USDC
  CHALLENGE: parseUnits('15', 18), // 15 USDC
  ACTION_TYPE_FUNDING: parseUnits('100', 18), // 100 USDC
} as const;

// UI Constants
export const TOAST_DURATION = 5000;
export const MAX_RETRIES = 3;

// Error Messages
export const ERROR_MESSAGES = {
  WALLET_NOT_CONNECTED: 'Please connect your wallet first',
  INSUFFICIENT_ALLOWANCE: 'Please approve USDC spending first, then try again',
  TRANSACTION_FAILED: 'Transaction failed. Please try again.',
  MISSING_INFORMATION: 'Please provide all required information',
} as const;