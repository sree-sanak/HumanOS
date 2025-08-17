import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt, useChainId } from 'wagmi';
import { parseUnits, formatUnits } from 'viem';
import { toast } from 'sonner';
import { readContract, getPublicClient, multicall } from '@wagmi/core';
import { config } from '@/config/wagmi';
import { getNetworkName } from '@/config/networks';

// Import contract ABIs
import HumanOSABI from '@/contracts/HumanOS.json';
import ActionTokenABI from '@/contracts/ActionToken.json';
import MockUSDCABI from '@/contracts/MockUSDC.json';
import UniswapV2RouterABI from '@/contracts/UniswapV2Router02.json';

// Import deployments
import deployments from '@/contracts/deployments.json';

export interface ActionType {
  name: string;
  tokenAddress: string;
  liquidityPool: string;
  requester: string;
  price: string;
  totalVideos: number;
  fundingAmount: string;
}

export interface Submission {
  id: number;
  submitter: string;
  actionType: string;
  videoHash: string;
  stakeAmount: string;
  submissionTime: number;
  approved: boolean;
  processed: boolean;
  // Legacy fields for backward compatibility (can be removed later)
  challengeDeadline?: number;
  challenged?: boolean;
  challenger?: string;
  challengerStake?: string;
  resolved?: boolean;
  tokenMinted?: boolean;
}

// Utility functions for rate limiting and caching
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const retryWithBackoff = async <T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> => {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error: any) {
      // Check if it's a rate limit error
      if (error?.message?.includes('429') || error?.message?.includes('Too Many Requests')) {
        if (attempt < maxRetries - 1) {
          const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 1000;
          console.log(`Rate limited, retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries})`);
          await sleep(delay);
          continue;
        }
      }
      throw error;
    }
  }
  throw new Error('Max retries exceeded');
};

export const useHumanOS = () => {
  const { address, isConnected } = useAccount();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  });

  // State for multi-step transactions
  const [pendingApproval, setPendingApproval] = useState(false);
  const [pendingWithdraw, setPendingWithdraw] = useState<{actionType: string, balance: string} | null>(null);

  const [actionTypes, setActionTypes] = useState<ActionType[]>([]);
  const [userSubmissions, setUserSubmissions] = useState<Submission[]>([]);
  const [allSubmissions, setAllSubmissions] = useState<Submission[]>([]);
  const [pendingChallenges, setPendingChallenges] = useState<Submission[]>([]);
  const [userTokenBalances, setUserTokenBalances] = useState<Record<string, string>>({});
  const [requestCache] = useState(new Map());
  const [isLoadingActionTypes, setIsLoadingActionTypes] = useState(false);
  const [isLoadingSubmissions, setIsLoadingSubmissions] = useState(false);

  // Get current chain ID and contract addresses
  const chainId = useChainId();
  const networkName = getNetworkName(chainId);
  const networkDeployments = deployments[networkName as keyof typeof deployments];
  
  const humanOSAddress = networkDeployments?.contracts?.HumanOS;
  const usdcAddress = networkDeployments?.contracts?.MockUSDC;
  const routerAddress = networkDeployments?.contracts?.UniswapV2Router02;

  // Cached contract read function
  const cachedReadContract = useCallback(async (functionName: string, args: any[]) => {
    const cacheKey = `${functionName}-${JSON.stringify(args)}`;
    
    if (requestCache.has(cacheKey)) {
      return requestCache.get(cacheKey);
    }
    
    try {
      const result = await retryWithBackoff(() => 
        readContract(config, {
          address: humanOSAddress as `0x${string}`,
          abi: HumanOSABI.abi,
          functionName,
          args,
        })
      );
      
      // Cache the result for 30 seconds
      requestCache.set(cacheKey, result);
      setTimeout(() => {
        requestCache.delete(cacheKey);
      }, 30000);
      
      return result;
    } catch (error) {
      throw error;
    }
  }, [humanOSAddress, requestCache]);

  // Read user's USDC balance
  const { data: usdcBalance } = useReadContract({
    address: usdcAddress as `0x${string}`,
    abi: MockUSDCABI.abi,
    functionName: 'balanceOf',
    args: [address],
  });

  // Read protocol stats
  const { data: nextSubmissionId } = useReadContract({
    address: humanOSAddress as `0x${string}`,
    abi: HumanOSABI.abi,
    functionName: 'nextSubmissionId',
  });

  // Request new action type - Step 1: Approve USDC spending  
  const approveUSDCForActionType = async (usdcAmount: string) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      const amount = parseUnits(usdcAmount, 18); // MockUSDC has 18 decimals
      
      toast.info('Step 1: Approving USDC spending...');
      writeContract({
        address: usdcAddress as `0x${string}`,
        abi: MockUSDCABI.abi,
        functionName: 'approve',
        args: [humanOSAddress, amount],
      });
    } catch (error) {
      console.error('Error approving USDC:', error);
      toast.error('Failed to approve USDC spending');
    }
  };

  // Request new action type - Step 2: Create action type
  const requestNewActionType = async (actionType: string, usdcAmount: string) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      const amount = parseUnits(usdcAmount, 18); // MockUSDC has 18 decimals
      
      toast.info('Step 2: Creating action type...');
      writeContract({
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'requestNewActionType',
        args: [actionType, amount],
      });
    } catch (error) {
      console.error('Error creating action type:', error);
      toast.error('Failed to create action type');
    }
  };

  // Approve USDC for video submission - Step 1
  const approveUSDCForVideo = async () => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      const stakeAmount = parseUnits('10', 18); // 10 USDC stake
      
      toast.info('Step 1: Approving deposit...');
      writeContract({
        address: usdcAddress as `0x${string}`,
        abi: MockUSDCABI.abi,
        functionName: 'approve',
        args: [humanOSAddress, stakeAmount],
      });
    } catch (error) {
      console.error('Error approving USDC:', error);
      toast.error('Failed to approve deposit');
    }
  };

  // Submit video - Step 2
  const submitVideo = async (actionType: string, videoHash: string) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      toast.info('Step 2: Submitting video...');
      writeContract({
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'submitVideo',
        args: [actionType, videoHash],
      });
    } catch (error) {
      console.error('Error submitting video:', error);
      toast.error('Failed to submit video');
    }
  };

  // Challenge submission
  const challengeSubmission = async (submissionId: number) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      const challengeStake = parseUnits('15', 18); // 15 USDC stake
      
      // First approve USDC spending
      await writeContract({
        address: usdcAddress as `0x${string}`,
        abi: MockUSDCABI.abi,
        functionName: 'approve',
        args: [humanOSAddress, challengeStake],
      });

      // Then challenge submission
      await writeContract({
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'challengeSubmission',
        args: [submissionId],
      });

      toast.success('Challenge submitted successfully!');
    } catch (error) {
      console.error('Error challenging submission:', error);
      toast.error('Failed to challenge submission');
    }
  };

  // Claim auto-approval after 24 hours
  const claimToken = async (submissionId: number) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      await writeContract({
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'claimApproval',
        args: [submissionId],
      });

      toast.success('Auto-approval claimed successfully!');
    } catch (error) {
      console.error('Error claiming approval:', error);
      toast.error('Failed to claim auto-approval');
    }
  };

  // Purchase video access
  const purchaseVideoAccess = async (actionType: string, numVideos: number, usdcAmount: string) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      const amount = parseUnits(usdcAmount, 18);
      
      // First approve USDC spending
      await writeContract({
        address: usdcAddress as `0x${string}`,
        abi: MockUSDCABI.abi,
        functionName: 'approve',
        args: [humanOSAddress, amount],
      });

      // Then purchase video access
      await writeContract({
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'purchaseVideoAccess',
        args: [actionType, numVideos, amount],
      });

      toast.success('Video access purchased successfully!');
    } catch (error) {
      console.error('Error purchasing video access:', error);
      toast.error('Failed to purchase video access');
    }
  };

  // Resolve challenge (admin only)
  const resolveChallenge = async (submissionId: number, submitterWasRight: boolean) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      await writeContract({
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'resolveChallenge',
        args: [submissionId, submitterWasRight],
      });

      toast.success('Challenge resolved successfully!');
    } catch (error) {
      console.error('Error resolving challenge:', error);
      toast.error('Failed to resolve challenge');
    }
  };

  // Withdraw protocol fees (admin only)
  const withdrawProtocolFees = async () => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      await writeContract({
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'withdrawProtocolFees',
        args: [],
      });

      toast.success('Protocol fees withdrawn successfully!');
    } catch (error) {
      console.error('Error withdrawing fees:', error);
      toast.error('Failed to withdraw fees');
    }
  };

  // Approve submission (admin only)
  const approveSubmission = async (submissionId: number) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      await writeContract({
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'approveSubmission',
        args: [submissionId],
      });

      toast.success('Submission approved successfully!');
    } catch (error) {
      console.error('Error approving submission:', error);
      toast.error('Failed to approve submission');
    }
  };

  // Deny submission (admin only)
  const denySubmission = async (submissionId: number) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      await writeContract({
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'denySubmission',
        args: [submissionId],
      });

      toast.success('Submission denied successfully!');
    } catch (error) {
      console.error('Error denying submission:', error);
      toast.error('Failed to deny submission');
    }
  };

  // Complete the token swap after approval
  const completeTokenSwap = async (actionType: string, balance: string) => {
    if (!isConnected || !routerAddress || !usdcAddress) return;

    try {
      // Get token address for this action type
      const tokenAddress = await readContract(config, {
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'actionTokens',
        args: [actionType],
      });

      console.log('Token swap details:', {
        actionType,
        balance,
        tokenAddress,
        routerAddress,
        usdcAddress
      });

      const amountIn = parseUnits(balance, 18);
      const path = [tokenAddress, usdcAddress]; // Token -> USDC
      const deadline = Math.floor(Date.now() / 1000) + 60 * 20; // 20 minutes from now
      
      console.log('Swap parameters:', {
        amountIn: amountIn.toString(),
        path,
        deadline,
        to: address
      });

      // Check if liquidity pool exists for this pair
      try {
        const liquidityPool = await readContract(config, {
          address: humanOSAddress as `0x${string}`,
          abi: HumanOSABI.abi,
          functionName: 'liquidityPools',
          args: [actionType],
        });
        console.log('Liquidity pool for', actionType, ':', liquidityPool);
        
        if (!liquidityPool || liquidityPool === '0x0000000000000000000000000000000000000000') {
          toast.error('No liquidity pool found for this token');
          return;
        }
      } catch (poolError) {
        console.error('Error checking liquidity pool:', poolError);
        toast.error('Error checking liquidity pool');
        return;
      }
      
      toast.info('Step 2: Swapping tokens for USDC...');
      writeContract({
        address: routerAddress as `0x${string}`,
        abi: UniswapV2RouterABI.abi,
        functionName: 'swapExactTokensForTokens',
        args: [
          amountIn,           // amountIn
          0,                  // amountOutMin (0 for simplicity, in production use proper slippage)
          path,               // path
          address,            // to (user's address)
          deadline           // deadline
        ],
      });
    } catch (error) {
      console.error('Error completing swap:', error);
      toast.error(`Failed to complete swap: ${error.message || 'Unknown error'}`);
    }
  };

  // Sell tokens for a specific action type
  const sellTokensForActionType = async (actionType: string) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    if (!routerAddress || !usdcAddress) {
      toast.error('Router or USDC address not found');
      return;
    }

    const balance = userTokenBalances[actionType];
    if (!balance || parseFloat(balance) <= 0) {
      toast.error('No tokens to sell for this action type');
      return;
    }

    // If we have a pending withdraw for this action type, complete the swap
    if (pendingWithdraw && pendingWithdraw.actionType === actionType) {
      await completeTokenSwap(pendingWithdraw.actionType, pendingWithdraw.balance);
      setPendingWithdraw(null);
      return;
    }

    try {
      // Get token address for this action type
      const tokenAddress = await readContract(config, {
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'actionTokens',
        args: [actionType],
      });

      if (!tokenAddress || tokenAddress === '0x0000000000000000000000000000000000000000') {
        toast.error('Action token not found');
        return;
      }

      const amountIn = parseUnits(balance, 18); // Action tokens have 18 decimals

      // Set pending withdraw state
      setPendingWithdraw({ actionType, balance });

      toast.info('Step 1: Approving token spending...');
      writeContract({
        address: tokenAddress as `0x${string}`,
        abi: ActionTokenABI.abi,
        functionName: 'approve',
        args: [routerAddress, amountIn],
      });

    } catch (error) {
      console.error('Error selling tokens:', error);
      toast.error('Failed to sell tokens');
      setPendingWithdraw(null);
    }
  };

  // Get token price
  const getTokenPrice = useCallback(async (actionType: string) => {
    if (!humanOSAddress) return '0';
    
    try {
      const result = await retryWithBackoff(() => 
        readContract(config, {
          address: humanOSAddress as `0x${string}`,
          abi: HumanOSABI.abi,
          functionName: 'getTokenPrice',
          args: [actionType],
        })
      );
      return formatUnits(result as bigint, 18); // MockUSDC decimals
    } catch (error) {
      console.error('Error getting token price:', error);
      return '0';
    }
  }, [humanOSAddress]);

  // Get user's token balance for a specific action token
  const getUserTokenBalance = useCallback(async (actionType: string, userAddress: string) => {
    if (!humanOSAddress || !userAddress) return '0';
    
    try {
      // Get the token address for this action type
      const tokenAddress = await retryWithBackoff(() => 
        readContract(config, {
          address: humanOSAddress as `0x${string}`,
          abi: HumanOSABI.abi,
          functionName: 'actionTokens',
          args: [actionType],
        })
      );

      if (!tokenAddress || tokenAddress === '0x0000000000000000000000000000000000000000') {
        return '0';
      }

      // Get the balance from the action token contract
      const balance = await retryWithBackoff(() => 
        readContract(config, {
          address: tokenAddress as `0x${string}`,
          abi: ActionTokenABI.abi,
          functionName: 'balanceOf',
          args: [userAddress],
        })
      );

      return formatUnits(balance as bigint, 18); // Action tokens have 18 decimals
    } catch (error) {
      console.error(`Error getting token balance for ${actionType}:`, error);
      return '0';
    }
  }, [humanOSAddress]);

  // Load all user's token balances
  const loadUserTokenBalances = useCallback(async () => {
    if (!address || actionTypes.length === 0) return;
    
    try {
      const balances: Record<string, string> = {};
      
      // Get balances for all action types in parallel
      const balancePromises = actionTypes.map(async (actionType) => {
        const balance = await getUserTokenBalance(actionType.name, address);
        return { actionType: actionType.name, balance };
      });
      
      const results = await Promise.all(balancePromises);
      results.forEach(({ actionType, balance }) => {
        balances[actionType] = balance;
      });
      
      setUserTokenBalances(balances);
    } catch (error) {
      console.error('Error loading user token balances:', error);
    }
  }, [address, actionTypes, getUserTokenBalance]);

  // Get funding amount from liquidity pool reserves
  const getFundingAmount = useCallback(async (actionType: string) => {
    if (!humanOSAddress) return '0';
    
    try {
      // Get the liquidity pool address
      const liquidityPool = await retryWithBackoff(() => 
        readContract(config, {
          address: humanOSAddress as `0x${string}`,
          abi: HumanOSABI.abi,
          functionName: 'liquidityPools',
          args: [actionType],
        })
      );

      if (!liquidityPool || liquidityPool === '0x0000000000000000000000000000000000000000') {
        return '0';
      }

      // Get the reserves from the Uniswap pair
      const reserves = await readContract(config, {
        address: liquidityPool as `0x${string}`,
        abi: [
          {
            "constant": true,
            "inputs": [],
            "name": "getReserves",
            "outputs": [
              {"name": "reserve0", "type": "uint112"},
              {"name": "reserve1", "type": "uint112"},
              {"name": "blockTimestampLast", "type": "uint32"}
            ],
            "type": "function"
          },
          {
            "constant": true,
            "inputs": [],
            "name": "token0",
            "outputs": [{"name": "", "type": "address"}],
            "type": "function"
          },
          {
            "constant": true,
            "inputs": [],
            "name": "token1",
            "outputs": [{"name": "", "type": "address"}],
            "type": "function"
          }
        ],
        functionName: 'getReserves',
        args: [],
      });

      // Get token addresses to determine which reserve is USDC
      const token0 = await readContract(config, {
        address: liquidityPool as `0x${string}`,
        abi: [
          {
            "constant": true,
            "inputs": [],
            "name": "token0",
            "outputs": [{"name": "", "type": "address"}],
            "type": "function"
          }
        ],
        functionName: 'token0',
        args: [],
      });

      const token1 = await readContract(config, {
        address: liquidityPool as `0x${string}`,
        abi: [
          {
            "constant": true,
            "inputs": [],
            "name": "token1",
            "outputs": [{"name": "", "type": "address"}],
            "type": "function"
          }
        ],
        functionName: 'token1',
        args: [],
      });

      const [reserve0, reserve1] = reserves as [bigint, bigint, number];
      
      // Determine which token is USDC and return that reserve
      let usdcReserve: bigint;
      if ((token0 as string).toLowerCase() === usdcAddress?.toLowerCase()) {
        usdcReserve = reserve0;
      } else if ((token1 as string).toLowerCase() === usdcAddress?.toLowerCase()) {
        usdcReserve = reserve1;
      } else {
        return '0';
      }

      return formatUnits(usdcReserve, 18); // MockUSDC decimals
    } catch (error) {
      console.error('Error getting funding amount:', error);
      return '0';
    }
  }, [humanOSAddress, usdcAddress]);

  // Load available action types from the contract
  const loadActionTypes = useCallback(async () => {
    if (!humanOSAddress) return;

    setIsLoadingActionTypes(true);
    try {
      const actionTypesSet = new Set<string>();
      const totalSubmissions = Number(nextSubmissionId) || 0;

      // Use larger batches and parallel processing for better performance
      let allBatchResults: any[] = [];
      if (totalSubmissions > 0) {
        const BATCH_SIZE = 20; // Increased batch size
        console.log(`Loading ${totalSubmissions} submissions in parallel batches of ${BATCH_SIZE}...`);
        
        // Process all batches in parallel instead of sequentially
        const batchPromises = [];
        for (let batchStart = 0; batchStart < totalSubmissions; batchStart += BATCH_SIZE) {
          const batchEnd = Math.min(batchStart + BATCH_SIZE, totalSubmissions);
          
          const batchPromise = Promise.all(
            Array.from({ length: batchEnd - batchStart }, (_, i) =>
              retryWithBackoff(() => 
                readContract(config, {
                  address: humanOSAddress as `0x${string}`,
                  abi: HumanOSABI.abi,
                  functionName: 'submissions',
                  args: [batchStart + i],
                })
              ).catch(() => null)
            )
          );
          
          batchPromises.push(batchPromise);
        }
        
        // Wait for all batches to complete
        allBatchResults = await Promise.all(batchPromises);
        
        // Process results
        allBatchResults.flat().forEach((submission) => {
          if (submission && submission[3]) { // actionType is at index 3, not 5
            actionTypesSet.add(submission[3]);
          }
        });
      }

      // Test for known action types in parallel
      const knownActionTypes = ['dancing', 'use_mouse', 'cap_bottle', 'uncap_pen', 'waving'];
      
      const knownTypePromises = knownActionTypes.map(async (actionType) => {
        try {
          const result = await cachedReadContract('actionTokens', [actionType]);
          if (result && result !== '0x0000000000000000000000000000000000000000') {
            return actionType;
          }
        } catch (error) {
          console.log(`Failed to test ${actionType}:`, error?.message);
        }
        return null;
      });
      
      const knownResults = await Promise.all(knownTypePromises);
      knownResults.forEach(actionType => {
        if (actionType) {
          actionTypesSet.add(actionType);
          console.log(`✅ ${actionType} exists in contract`);
        }
      });
      
      console.log(`Total discovered action types: ${actionTypesSet.size}`, Array.from(actionTypesSet));

      // Also try to discover any other action types by testing common patterns
      const additionalTestTypes = ['waving', 'pointing', 'clapping', 'jumping', 'running'];
      const additionalTypePromises = additionalTestTypes.map(async (actionType) => {
        if (!actionTypesSet.has(actionType)) {
          try {
            const result = await cachedReadContract('actionTokens', [actionType]);
            if (result && result !== '0x0000000000000000000000000000000000000000') {
              return actionType;
            }
          } catch (error) {
            // Ignore errors for test types
          }
        }
        return null;
      });
      
      const additionalResults = await Promise.all(additionalTypePromises);
      additionalResults.forEach(actionType => {
        if (actionType) {
          actionTypesSet.add(actionType);
          console.log(`✅ Additional type ${actionType} exists in contract`);
        }
      });

      // Load details for all action types in parallel
      const actionTypePromises = Array.from(actionTypesSet).map(async (actionTypeName) => {
        try {
          // Batch all contract calls for this action type in parallel
          const [tokenAddress, liquidityPool, requester, price, fundingAmount] = await Promise.all([
            cachedReadContract('actionTokens', [actionTypeName]).catch(() => '0x0000000000000000000000000000000000000000'),
            cachedReadContract('liquidityPools', [actionTypeName]).catch(() => '0x0000000000000000000000000000000000000000'),
            cachedReadContract('actionRequesters', [actionTypeName]).catch(() => '0x0000000000000000000000000000000000000000'),
            getTokenPrice(actionTypeName),
            getFundingAmount(actionTypeName),
          ]);

          // Count videos from current batch results instead of allSubmissions
          const totalVideos = allBatchResults.flat().filter(submission => 
            submission && submission[3] === actionTypeName && submission[5] && submission[6] // approved && processed
          ).length;

          if (tokenAddress && tokenAddress !== '0x0000000000000000000000000000000000000000') {
            return {
              name: actionTypeName,
              tokenAddress: tokenAddress as string,
              liquidityPool: liquidityPool as string,
              requester: requester as string,
              price,
              totalVideos,
              fundingAmount,
            };
          }
        } catch (err) {
          console.error(`Error loading action type ${actionTypeName}:`, err);
        }
        return null;
      });

      const actionTypesResults = await Promise.all(actionTypePromises);
      const actionTypesData = actionTypesResults.filter(Boolean) as ActionType[];

      console.log('Loaded action types data:', actionTypesData);
      setActionTypes(actionTypesData);
    } catch (error) {
      console.error('Error loading action types:', error);
    } finally {
      setIsLoadingActionTypes(false);
    }
  }, [humanOSAddress, nextSubmissionId, getFundingAmount, getTokenPrice, allSubmissions]);

  // Load all submissions from the contract
  const loadAllSubmissions = useCallback(async () => {
    if (!humanOSAddress || !nextSubmissionId) return;

    setIsLoadingSubmissions(true);
    try {
      const submissions: Submission[] = [];
      const totalSubmissions = Number(nextSubmissionId);

      for (let i = 0; i < totalSubmissions; i++) {
        try {
          const submission = await readContract(config, {
            address: humanOSAddress as `0x${string}`,
            abi: HumanOSABI.abi,
            functionName: 'submissions',
            args: [i],
          });

          if (submission) {
            const submissionTime = Number(submission[2]) || 0;
            const stakeAmount = submission[1] ? formatUnits(submission[1], 18) : '0';
            
            submissions.push({
              id: i,
              submitter: submission[0],        // address submitter
              stakeAmount,                     // uint256 stakeAmount (formatted)
              submissionTime,                  // uint256 submissionTime
              actionType: submission[3] || '', // string actionType
              videoHash: submission[4] || '',  // string videoHash
              approved: Boolean(submission[5]), // bool approved
              processed: Boolean(submission[6]), // bool processed
              // Legacy fields for backward compatibility
              challengeDeadline: submissionTime > 0 ? submissionTime + 24 * 60 * 60 : 0,
              challenged: false,
              challenger: '0x0000000000000000000000000000000000000000',
              challengerStake: '0',
              resolved: Boolean(submission[6]),
              tokenMinted: Boolean(submission[5]) && Boolean(submission[6]),
            });
          }
        } catch (err) {
          // Skip invalid submissions
          continue;
        }
      }

      setAllSubmissions(submissions);
    } catch (error) {
      console.error('Error loading all submissions:', error);
    } finally {
      setIsLoadingSubmissions(false);
    }
  }, [humanOSAddress, nextSubmissionId]);

  // Load submissions for current user
  const loadUserSubmissions = useCallback(async () => {
    if (!address || !nextSubmissionId) return;

    try {
      const submissions: Submission[] = [];
      const totalSubmissions = Number(nextSubmissionId);

      // This is a simplified version - in production you'd want to use events or indexing
      for (let i = 0; i < totalSubmissions; i++) {
        try {
          const submission = await readContract(config, {
            address: humanOSAddress as `0x${string}`,
            abi: HumanOSABI.abi,
            functionName: 'submissions',
            args: [i],
          });

          if (submission && submission[0].toLowerCase() === address.toLowerCase()) {
            console.log('Raw submission data:', submission);
            const submissionTime = Number(submission[2]) || 0;
            const stakeAmount = submission[1] ? formatUnits(submission[1], 18) : '0';
            
            submissions.push({
              id: i,
              submitter: submission[0],        // address submitter
              stakeAmount,                     // uint256 stakeAmount (formatted)
              submissionTime,                  // uint256 submissionTime
              actionType: submission[3] || '', // string actionType
              videoHash: submission[4] || '',  // string videoHash
              approved: Boolean(submission[5]), // bool approved
              processed: Boolean(submission[6]), // bool processed
              // Legacy fields for backward compatibility
              challengeDeadline: submissionTime > 0 ? submissionTime + 24 * 60 * 60 : 0,
              challenged: false,
              challenger: '0x0000000000000000000000000000000000000000',
              challengerStake: '0',
              resolved: Boolean(submission[6]),
              tokenMinted: Boolean(submission[5]) && Boolean(submission[6]),
            });
          }
        } catch (err) {
          // Skip invalid submissions
          continue;
        }
      }

      setUserSubmissions(submissions);
    } catch (error) {
      console.error('Error loading user submissions:', error);
    }
  }, [address, nextSubmissionId, humanOSAddress]);

  // Utility function to format USDC amounts for display
  const formatUSDCAmount = (amount: string) => {
    const num = parseFloat(amount);
    // Format with commas and limit to 2 decimal places for currency display
    return num.toLocaleString('en-US', { 
      minimumFractionDigits: 0, 
      maximumFractionDigits: 2 
    });
  };

  // Format USDC balance for display - memoized to prevent recalculation
  const formattedUSDCBalance = useMemo(() => {
    if (!usdcBalance) return '0';
    const formatted = formatUnits(usdcBalance as bigint, 18);
    return formatUSDCAmount(formatted);
  }, [usdcBalance]);

  useEffect(() => {
    if (humanOSAddress && nextSubmissionId) {
      loadAllSubmissions();
      loadActionTypes();
    }
  }, [nextSubmissionId, humanOSAddress]);

  useEffect(() => {
    if (address && nextSubmissionId && humanOSAddress) {
      loadUserSubmissions();
    }
  }, [address, nextSubmissionId, humanOSAddress]);

  useEffect(() => {
    if (address && actionTypes.length > 0) {
      loadUserTokenBalances();
    }
  }, [address, actionTypes, loadUserTokenBalances]);

  useEffect(() => {
    if (isConfirmed) {
      // Reload data after successful transaction
      loadActionTypes();
      loadUserSubmissions();
      loadAllSubmissions();
      if (address) {
        loadUserTokenBalances();
      }
    }
  }, [isConfirmed, address, loadUserTokenBalances]);

  return {
    // State
    actionTypes,
    userSubmissions,
    allSubmissions,
    pendingChallenges,
    userTokenBalances,
    pendingWithdraw,
    usdcBalance: formattedUSDCBalance,
    
    // Loading states
    isLoadingActionTypes,
    isLoadingSubmissions,
    
    // Transaction state
    isPending,
    isConfirming,
    isConfirmed,
    error,
    hash,
    
    // Functions
    approveUSDCForActionType,
    requestNewActionType,
    approveUSDCForVideo,
    submitVideo,
    challengeSubmission,
    claimToken,
    purchaseVideoAccess,
    resolveChallenge,
    withdrawProtocolFees,
    approveSubmission,
    denySubmission,
    getTokenPrice,
    loadUserSubmissions,
    loadActionTypes,
    loadUserTokenBalances,
    sellTokensForActionType,
  };
};

