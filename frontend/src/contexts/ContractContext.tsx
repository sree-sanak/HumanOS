import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useChainId } from 'wagmi';
import { parseUnits, formatUnits } from 'viem';
import { toast } from 'sonner';
import { readContract } from '@wagmi/core';
import { config } from '@/config/wagmi';
import { getNetworkName } from '@/config/networks';

import HumanOSABI from '@/contracts/HumanOS.json';
import ActionTokenABI from '@/contracts/ActionToken.json';
import MockUSDCABI from '@/contracts/MockUSDC.json';
import UniswapV2RouterABI from '@/contracts/UniswapV2Router02.json';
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
  challengeDeadline?: number;
  challenged?: boolean;
  challenger?: string;
  challengerStake?: string;
  resolved?: boolean;
  tokenMinted?: boolean;
}

interface RequestQueue {
  id: string;
  contractAddress: string;
  functionName: string;
  args: any[];
  resolve: (value: any) => void;
  reject: (error: any) => void;
}

interface ContractContextType {
  // State
  actionTypes: ActionType[];
  userSubmissions: Submission[];
  allSubmissions: Submission[];
  userTokenBalances: Record<string, string>;
  usdcBalance: string;
  nextSubmissionId: number;
  
  // Loading states
  isLoadingActionTypes: boolean;
  isLoadingSubmissions: boolean;
  isInitializing: boolean;
  loadingStage: string;
  
  // Transaction state
  isPending: boolean;
  isConfirming: boolean;
  isConfirmed: boolean;
  error: any;
  hash: string | undefined;
  
  // Functions
  approveUSDCForActionType: (usdcAmount: string) => Promise<void>;
  requestNewActionType: (actionType: string, usdcAmount: string) => Promise<void>;
  approveUSDCForVideo: () => Promise<void>;
  submitVideo: (actionType: string, videoHash: string) => Promise<void>;
  claimToken: (submissionId: number) => Promise<void>;
  sellTokensForActionType: (actionType: string) => Promise<void>;
  approveSubmission: (submissionId: number) => Promise<void>;
  denySubmission: (submissionId: number) => Promise<void>;
  withdrawProtocolFees: () => Promise<void>;
  
  // Data refresh
  refreshData: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  forceRefreshActionTypes: () => Promise<void>;
}

const ContractContext = createContext<ContractContextType | undefined>(undefined);

export const useContract = () => {
  const context = useContext(ContractContext);
  if (!context) {
    throw new Error('useContract must be used within a ContractProvider');
  }
  return context;
};

export const ContractProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { address, isConnected } = useAccount();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({ hash });

  // State
  const [actionTypes, setActionTypes] = useState<ActionType[]>([]);
  const [userSubmissions, setUserSubmissions] = useState<Submission[]>([]);
  const [allSubmissions, setAllSubmissions] = useState<Submission[]>([]);
  const [userTokenBalances, setUserTokenBalances] = useState<Record<string, string>>({});
  const [usdcBalance, setUsdcBalance] = useState('0');
  const [nextSubmissionId, setNextSubmissionId] = useState(0);
  
  // Loading states
  const [isLoadingActionTypes, setIsLoadingActionTypes] = useState(false);
  const [isLoadingSubmissions, setIsLoadingSubmissions] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  // Request queue and cache
  const requestQueue = useRef<RequestQueue[]>([]);
  const isProcessingQueue = useRef(false);
  const cache = useRef(new Map<string, { data: any; timestamp: number; ttl: number }>());
  const lastRefresh = useRef<{ [key: string]: number }>({});

  // Network info
  const chainId = useChainId();
  const networkName = getNetworkName(chainId);
  const networkDeployments = deployments[networkName as keyof typeof deployments];
  
  const humanOSAddress = networkDeployments?.contracts?.HumanOS;
  const usdcAddress = networkDeployments?.contracts?.MockUSDC;
  const routerAddress = networkDeployments?.contracts?.UniswapV2Router02;

  // Request queue processor with rate limiting
  const processQueue = useCallback(async () => {
    if (isProcessingQueue.current || requestQueue.current.length === 0) return;
    
    isProcessingQueue.current = true;
    
    try {
      // Process requests in pairs with 400ms delay - balanced approach for Hedera
      const BATCH_SIZE = 2;
      const DELAY_BETWEEN_BATCHES = 400;
      
      while (requestQueue.current.length > 0) {
        const batch = requestQueue.current.splice(0, BATCH_SIZE);
        
        // Process batch in parallel with retry logic
        const promises = batch.map(async (request) => {
          let retries = 3;
          while (retries > 0) {
            try {
              const result = await readContract(config, {
                address: request.contractAddress as `0x${string}`,
                abi: getABIForContract(request.contractAddress),
                functionName: request.functionName,
                args: request.args,
              });
              request.resolve(result);
              return;
            } catch (error: any) {
              // Check if it's a rate limit error
              if (error?.message?.includes('429') || error?.message?.includes('Rate limit') || error?.details?.code === -32605) {
                retries--;
                if (retries > 0) {
                  // Wait longer between retries for rate limits
                  await new Promise(resolve => setTimeout(resolve, 2000));
                  continue;
                }
              }
              request.reject(error);
              return;
            }
          }
        });
        
        await Promise.all(promises);
        
        // Delay between batches if more requests exist
        if (requestQueue.current.length > 0) {
          await new Promise(resolve => setTimeout(resolve, DELAY_BETWEEN_BATCHES));
        }
      }
    } finally {
      isProcessingQueue.current = false;
    }
  }, []);

  // Uniswap V2 Pair ABI for liquidity pools
  const UNISWAP_V2_PAIR_ABI = [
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
  ];

  // Get appropriate ABI for contract address
  const getABIForContract = (contractAddress: string) => {
    if (contractAddress === humanOSAddress) return HumanOSABI.abi;
    if (contractAddress === usdcAddress) return MockUSDCABI.abi;
    if (contractAddress === routerAddress) return UniswapV2RouterABI.abi;
    
    return ActionTokenABI.abi; // Default for action tokens
  };

  // Cached contract read with queue management
  const queuedReadContract = useCallback(
    (contractAddress: string, functionName: string, args: any[], ttlSeconds: number = 30): Promise<any> => {
      const cacheKey = `${contractAddress}-${functionName}-${JSON.stringify(args)}`;
      
      // Check cache first
      const cached = cache.current.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < cached.ttl * 1000) {
        return Promise.resolve(cached.data);
      }
      
      return new Promise((resolve, reject) => {
        const requestId = `${Date.now()}-${Math.random()}`;
        
        requestQueue.current.push({
          id: requestId,
          contractAddress,
          functionName,
          args,
          resolve: (data) => {
            // Cache the result
            cache.current.set(cacheKey, {
              data,
              timestamp: Date.now(),
              ttl: ttlSeconds
            });
            resolve(data);
          },
          reject
        });
        
        // Start processing queue
        processQueue();
      });
    },
    [processQueue]
  );

  // Load basic contract data
  const loadBasicData = useCallback(async () => {
    if (!humanOSAddress || !usdcAddress) return;
    
    try {
      // Load next submission ID and user USDC balance in parallel
      const promises = [
        queuedReadContract(humanOSAddress, 'nextSubmissionId', []),
      ];
      
      if (address) {
        promises.push(queuedReadContract(usdcAddress, 'balanceOf', [address]));
      }
      
      const results = await Promise.all(promises);
      
      setNextSubmissionId(Number(results[0]) || 0);
      
      if (address && results[1]) {
        const formatted = formatUnits(results[1] as bigint, 18);
        setUsdcBalance(parseFloat(formatted).toLocaleString('en-US', { 
          minimumFractionDigits: 0, 
          maximumFractionDigits: 2 
        }));
      }
    } catch (error) {
      console.error('Error loading basic data:', error);
    }
  }, [humanOSAddress, usdcAddress, address, queuedReadContract]);

  // Load all submissions efficiently using events (if available) or optimized batching
  const loadAllSubmissions = useCallback(async () => {
    if (!humanOSAddress || nextSubmissionId === 0) return;
    
    setIsLoadingSubmissions(true);
    try {
      const submissions: Submission[] = [];
      
      // Batch load submissions in groups of 15 for faster loading
      const BATCH_SIZE = 15;
      const batches = Math.ceil(nextSubmissionId / BATCH_SIZE);
      
      for (let batchIndex = 0; batchIndex < batches; batchIndex++) {
        const batchPromises = [];
        const startIndex = batchIndex * BATCH_SIZE;
        const endIndex = Math.min(startIndex + BATCH_SIZE, nextSubmissionId);
        
        for (let i = startIndex; i < endIndex; i++) {
          batchPromises.push(
            queuedReadContract(humanOSAddress, 'submissions', [i], 60) // Cache for 60 seconds
          );
        }
        
        const batchResults = await Promise.all(batchPromises);
        
        batchResults.forEach((submission, index) => {
          if (submission) {
            const submissionId = startIndex + index;
            const submissionTime = Number(submission[2]) || 0;
            const stakeAmount = submission[1] ? formatUnits(submission[1], 18) : '0';
            
            submissions.push({
              id: submissionId,
              submitter: submission[0],
              stakeAmount,
              submissionTime,
              actionType: submission[3] || '',
              videoHash: submission[4] || '',
              approved: Boolean(submission[5]),
              processed: Boolean(submission[6]),
              challengeDeadline: submissionTime > 0 ? submissionTime + 24 * 60 * 60 : 0,
              challenged: false,
              challenger: '0x0000000000000000000000000000000000000000',
              challengerStake: '0',
              resolved: Boolean(submission[6]),
              tokenMinted: Boolean(submission[5]) && Boolean(submission[6]),
            });
          }
        });
        
        // Small delay between batches
        if (batchIndex < batches - 1) {
          await new Promise(resolve => setTimeout(resolve, 50));
        }
      }
      
      // Only update if the data has actually changed
      setAllSubmissions(prevSubmissions => {
        if (prevSubmissions.length !== submissions.length) {
          return submissions;
        }
        return prevSubmissions;
      });
      
      // Filter user submissions
      if (address) {
        const userSubs = submissions.filter(
          sub => sub.submitter.toLowerCase() === address.toLowerCase()
        );
        setUserSubmissions(prevUserSubs => {
          if (prevUserSubs.length !== userSubs.length) {
            return userSubs;
          }
          return prevUserSubs;
        });
      }
      
    } catch (error) {
      console.error('Error loading submissions:', error);
    } finally {
      setIsLoadingSubmissions(false);
    }
  }, [humanOSAddress, nextSubmissionId, address, queuedReadContract]);

  // Get token price for an action type
  const getTokenPrice = useCallback(async (actionTypeName: string): Promise<string> => {
    if (!humanOSAddress) return '0';
    
    try {
      const result = await queuedReadContract(humanOSAddress, 'getTokenPrice', [actionTypeName], 60);
      return formatUnits(result as bigint, 18);
    } catch (error) {
      console.error('Error getting token price:', error);
      return '0';
    }
  }, [humanOSAddress, queuedReadContract]);

  // Get funding amount from liquidity pool reserves
  const getFundingAmount = useCallback(async (actionTypeName: string): Promise<string> => {
    if (!humanOSAddress || !usdcAddress) return '0';
    
    try {
      // Get the liquidity pool address
      const liquidityPool = await queuedReadContract(humanOSAddress, 'liquidityPools', [actionTypeName], 300);

      if (!liquidityPool || liquidityPool === '0x0000000000000000000000000000000000000000') {
        return '0';
      }

      // Use readContract directly with the specific Uniswap V2 Pair ABI
      const [reserves, token0, token1] = await Promise.all([
        readContract(config, {
          address: liquidityPool as `0x${string}`,
          abi: UNISWAP_V2_PAIR_ABI,
          functionName: 'getReserves',
          args: [],
        }),
        readContract(config, {
          address: liquidityPool as `0x${string}`,
          abi: UNISWAP_V2_PAIR_ABI,
          functionName: 'token0',
          args: [],
        }),
        readContract(config, {
          address: liquidityPool as `0x${string}`,
          abi: UNISWAP_V2_PAIR_ABI,
          functionName: 'token1',
          args: [],
        })
      ]);

      const [reserve0, reserve1] = reserves as [bigint, bigint, number];
      
      // Determine which token is USDC and return that reserve
      let usdcReserve: bigint;
      if ((token0 as string).toLowerCase() === usdcAddress.toLowerCase()) {
        usdcReserve = reserve0;
      } else if ((token1 as string).toLowerCase() === usdcAddress.toLowerCase()) {
        usdcReserve = reserve1;
      } else {
        return '0';
      }

      return formatUnits(usdcReserve, 18);
    } catch (error) {
      console.error('Error getting funding amount:', error);
      return '0';
    }
  }, [humanOSAddress, usdcAddress, queuedReadContract]);

  // Dynamically discover action types using contract events
  const discoverActionTypesFromContract = useCallback(async (): Promise<string[]> => {
    if (!humanOSAddress) return [];
    
    try {
      console.log('Discovering action types from ActionTypeRequested events...');
      
      // Use wagmi's getPublicClient to query logs
      const { getPublicClient } = await import('@wagmi/core');
      const { parseAbiItem } = await import('viem');
      const publicClient = getPublicClient(config);
      
      if (!publicClient) {
        throw new Error('Public client not available');
      }

      // Different networks have different log query limits
      const latestBlock = await publicClient.getBlockNumber();
      let blockRange = 10000n; // Default to 10k blocks for strict networks like Zircuit
      
      // Adjust block range based on network
      const networkName = getNetworkName(chainId);
      if (networkName === 'localhost' || networkName === 'hardhat') {
        blockRange = 100000n; // Local networks can handle more
      } else if (networkName === 'hedera') {
        blockRange = 20000n; // Hedera has 7-day limit
      } else {
        blockRange = 5000n; // Conservative for other testnets
      }
      
      const fromBlock = latestBlock > blockRange ? latestBlock - blockRange : 0n;
      
      const logs = await publicClient.getLogs({
        address: humanOSAddress as `0x${string}`,
        event: parseAbiItem('event ActionTypeRequested(string actionType, address requester, uint256 fee)'),
        fromBlock: fromBlock,
        toBlock: 'latest'
      });

      const discoveredTypes = logs.map((log: any) => {
        return log.args?.actionType;
      }).filter((actionType: string) => actionType && actionType.length > 0);

      const uniqueActionTypes = [...new Set(discoveredTypes)];
      console.log(`Discovered ${uniqueActionTypes.length} action types from events:`, uniqueActionTypes);
      
      return uniqueActionTypes;
    } catch (error) {
      console.error('Error discovering action types from events:', error);
      
      // Fallback: Try to get action types from submissions if event query fails
      console.log('Falling back to discovery from submissions...');
      const submissionActionTypes = [...new Set(allSubmissions.map(sub => sub.actionType).filter(Boolean))];
      console.log(`Fallback discovered ${submissionActionTypes.length} action types from submissions:`, submissionActionTypes);
      
      return submissionActionTypes;
    }
  }, [humanOSAddress, allSubmissions]);

  // Load action types efficiently
  const loadActionTypes = useCallback(async () => {
    if (!humanOSAddress) return;
    
    setIsLoadingActionTypes(true);
    try {
      // Get unique action types from submissions
      const submissionActionTypes = [...new Set(allSubmissions.map(sub => sub.actionType).filter(Boolean))];
      
      // Try to discover action types directly from contract state
      const contractActionTypes = await discoverActionTypesFromContract();
      
      // Combine both discovery methods
      const allPossibleActionTypes = [...new Set([...submissionActionTypes, ...contractActionTypes])];
      
      // Load action type data in parallel
      const actionTypePromises = allPossibleActionTypes.map(async (actionTypeName) => {
        if (!actionTypeName) return null;
        
        try {
          // Load all data for this action type in parallel
          const [tokenAddress, liquidityPool, requester, price, fundingAmount] = await Promise.all([
            queuedReadContract(humanOSAddress, 'actionTokens', [actionTypeName], 300),
            queuedReadContract(humanOSAddress, 'liquidityPools', [actionTypeName], 300),
            queuedReadContract(humanOSAddress, 'actionRequesters', [actionTypeName], 300),
            getTokenPrice(actionTypeName),
            getFundingAmount(actionTypeName),
          ]);
          
          if (tokenAddress && tokenAddress !== '0x0000000000000000000000000000000000000000') {
            // Calculate derived data
            const totalVideos = allSubmissions.filter(sub => 
              sub.actionType === actionTypeName && sub.tokenMinted && !sub.challenged
            ).length;
            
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
        } catch (error) {
          // Skip failed action types
        }
        return null;
      });
      
      const actionTypesResults = await Promise.all(actionTypePromises);
      const validActionTypes = actionTypesResults.filter(Boolean) as ActionType[];
      
      // Only update if the data has actually changed
      setActionTypes(prevTypes => {
        if (prevTypes.length !== validActionTypes.length ||
            !prevTypes.every((type, index) => 
              type.name === validActionTypes[index]?.name &&
              type.price === validActionTypes[index]?.price &&
              type.fundingAmount === validActionTypes[index]?.fundingAmount
            )) {
          return validActionTypes;
        }
        return prevTypes;
      });
      
    } catch (error) {
      console.error('Error loading action types:', error);
    } finally {
      setIsLoadingActionTypes(false);
    }
  }, [humanOSAddress, allSubmissions, queuedReadContract, getTokenPrice, getFundingAmount, discoverActionTypesFromContract]);

  // Get user's token balance for a specific action token
  const getUserTokenBalance = useCallback(async (actionTypeName: string, userAddress: string): Promise<string> => {
    if (!humanOSAddress || !userAddress) return '0';
    
    try {
      // Get the token address for this action type (use cache aggressively)
      const tokenAddress = await queuedReadContract(humanOSAddress, 'actionTokens', [actionTypeName], 600);

      if (!tokenAddress || tokenAddress === '0x0000000000000000000000000000000000000000') {
        return '0';
      }

      // Get the balance from the action token contract through the queue
      const balance = await queuedReadContract(tokenAddress as string, 'balanceOf', [userAddress], 60);

      return formatUnits(balance as bigint, 18);
    } catch (error) {
      return '0';
    }
  }, [humanOSAddress, queuedReadContract]);

  // Load user token balances for all action types
  const loadUserTokenBalances = useCallback(async () => {
    if (!address || actionTypes.length === 0) return;
    
    try {
      const balancePromises = actionTypes.map(async (actionType) => {
        try {
          const balance = await getUserTokenBalance(actionType.name, address);
          return {
            actionType: actionType.name,
            balance
          };
        } catch (error) {
          console.error(`Error loading balance for ${actionType.name}:`, error);
          return { actionType: actionType.name, balance: '0' };
        }
      });
      
      const results = await Promise.all(balancePromises);
      const balances: Record<string, string> = {};
      
      results.forEach(({ actionType, balance }) => {
        balances[actionType] = balance;
      });
      
      // Only update if the balances have actually changed
      setUserTokenBalances(prevBalances => {
        const hasChanged = Object.keys(balances).some(
          key => prevBalances[key] !== balances[key]
        ) || Object.keys(prevBalances).length !== Object.keys(balances).length;
        
        return hasChanged ? balances : prevBalances;
      });
    } catch (error) {
      console.error('Error loading user token balances:', error);
    }
  }, [address, actionTypes, getUserTokenBalance]);

  // Refresh all data
  const refreshData = useCallback(async () => {
    await loadBasicData();
    await loadAllSubmissions();
  }, [loadBasicData, loadAllSubmissions]);

  // Refresh user-specific data
  const refreshUserData = useCallback(async () => {
    if (!address) return;
    await loadBasicData();
    await loadUserTokenBalances();
  }, [address, loadBasicData, loadUserTokenBalances]);

  // Force refresh action types (for Companies page when no submissions exist)
  const forceRefreshActionTypes = useCallback(async () => {
    await loadActionTypes();
  }, [loadActionTypes]);

  // Write contract functions
  const approveUSDCForActionType = async (usdcAmount: string) => {
    if (!isConnected || !usdcAddress || !humanOSAddress) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      const amount = parseUnits(usdcAmount, 18);
      toast.info('Approving USDC spending...');
      
      await writeContract({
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

  const requestNewActionType = async (actionType: string, usdcAmount: string) => {
    if (!isConnected || !humanOSAddress) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      const amount = parseUnits(usdcAmount, 18);
      toast.info('Creating action type...');
      
      await writeContract({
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

  const approveUSDCForVideo = async () => {
    if (!isConnected || !usdcAddress || !humanOSAddress) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      const stakeAmount = parseUnits('10', 18);
      toast.info('Approving deposit...');
      
      await writeContract({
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

  const submitVideo = async (actionType: string, videoHash: string) => {
    if (!isConnected || !humanOSAddress) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      toast.info('Submitting video...');
      await writeContract({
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

  const claimToken = async (submissionId: number) => {
    if (!isConnected || !humanOSAddress) {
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

  const sellTokensForActionType = async (actionType: string) => {
    // TODO: Implement token selling logic
    toast.info('Token selling feature will be implemented');
  };

  const approveSubmission = async (submissionId: number) => {
    if (!isConnected || !humanOSAddress) {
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

  const denySubmission = async (submissionId: number) => {
    if (!isConnected || !humanOSAddress) {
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

  const withdrawProtocolFees = async () => {
    if (!isConnected || !humanOSAddress) {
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

  // Staged data loading to prevent initial rate limit flooding - optimized for top-to-bottom UI rendering
  const [loadingStage, setLoadingStage] = useState<'idle' | 'basic' | 'actionTypes' | 'balances' | 'submissions' | 'complete'>('idle');
  
  // Circuit breaker for rate limit handling
  const [rateLimitHit, setRateLimitHit] = useState(false);
  const [circuitBreakerActive, setCircuitBreakerActive] = useState(false);
  const [rateLimitCount, setRateLimitCount] = useState(0);
  const [lastRateLimitTime, setLastRateLimitTime] = useState(0);
  const circuitBreakerTimeout = useRef<NodeJS.Timeout | null>(null);

  // Stage 1: Initialize with basic data loading
  useEffect(() => {
    if (humanOSAddress && loadingStage === 'idle') {
      setIsInitializing(true);
      setLoadingStage('basic');
      loadBasicData().finally(() => {
        // Move to action types next for top UI sections
        setTimeout(() => setLoadingStage('actionTypes'), 300);
      });
    }
  }, [humanOSAddress, loadBasicData, loadingStage]);

  // Stage 2: Load action types for stats and opportunities sections
  useEffect(() => {
    if (loadingStage === 'actionTypes') {
      // Always try to load action types - needed for top UI sections
      loadActionTypes().finally(() => {
        setTimeout(() => setLoadingStage('balances'), 400);
      });
    }
  }, [loadingStage, loadActionTypes]);

  // Stage 3: Load user token balances for earnings calculation
  useEffect(() => {
    if (loadingStage === 'balances' && address && actionTypes.length > 0) {
      loadUserTokenBalances().finally(() => {
        setTimeout(() => setLoadingStage('submissions'), 400);
      });
    } else if (loadingStage === 'balances' && (!address || actionTypes.length === 0)) {
      // Skip to submissions if no user or no action types
      setTimeout(() => setLoadingStage('submissions'), 200);
    }
  }, [loadingStage, address, actionTypes, loadUserTokenBalances]);

  // Stage 4: Load submissions last (bottom of UI)
  useEffect(() => {
    if (loadingStage === 'submissions' && nextSubmissionId >= 0) {
      if (nextSubmissionId > 0) {
        loadAllSubmissions().finally(() => {
          setLoadingStage('complete');
          setIsInitializing(false);
        });
      } else {
        // No submissions, mark as complete
        setLoadingStage('complete');
        setIsInitializing(false);
      }
    }
  }, [loadingStage, nextSubmissionId, loadAllSubmissions]);

  // Refresh data after successful transaction
  useEffect(() => {
    if (isConfirmed) {
      // Clear relevant cache entries
      cache.current.clear();
      
      // Refresh data
      setTimeout(() => {
        refreshData();
        if (address) {
          refreshUserData();
        }
      }, 1000); // Wait a bit for blockchain to update
    }
  }, [isConfirmed, address, refreshData, refreshUserData]);

  const value: ContractContextType = {
    // State
    actionTypes,
    userSubmissions,
    allSubmissions,
    userTokenBalances,
    usdcBalance,
    nextSubmissionId,
    
    // Loading states
    isLoadingActionTypes,
    isLoadingSubmissions,
    isInitializing,
    loadingStage,
    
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
    claimToken,
    sellTokensForActionType,
    approveSubmission,
    denySubmission,
    withdrawProtocolFees,
    
    // Data refresh
    refreshData,
    refreshUserData,
    forceRefreshActionTypes,
  };

  return (
    <ContractContext.Provider value={value}>
      {children}
    </ContractContext.Provider>
  );
};