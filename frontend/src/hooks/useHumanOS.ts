import { useState, useEffect, useCallback } from 'react';
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt, useChainId } from 'wagmi';
import { parseUnits, formatUnits } from 'viem';
import { toast } from 'sonner';
import { readContract, getPublicClient } from '@wagmi/core';
import { config } from '@/config/wagmi';
import { getNetworkName } from '@/config/networks';

// Import contract ABIs
import HumanOSABI from '@/contracts/HumanOS.json';
import ActionTokenABI from '@/contracts/ActionToken.json';
import MockUSDCABI from '@/contracts/MockUSDC.json';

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
  challengeDeadline: number;
  challenged: boolean;
  challenger: string;
  challengerStake: string;
  resolved: boolean;
  tokenMinted: boolean;
}

export const useHumanOS = () => {
  const { address, isConnected } = useAccount();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  });

  const [actionTypes, setActionTypes] = useState<ActionType[]>([]);
  const [userSubmissions, setUserSubmissions] = useState<Submission[]>([]);
  const [allSubmissions, setAllSubmissions] = useState<Submission[]>([]);
  const [pendingChallenges, setPendingChallenges] = useState<Submission[]>([]);

  // Get current chain ID and contract addresses
  const chainId = useChainId();
  const networkName = getNetworkName(chainId);
  const networkDeployments = deployments[networkName as keyof typeof deployments];
  
  const humanOSAddress = networkDeployments?.contracts?.HumanOS;
  const usdcAddress = networkDeployments?.contracts?.MockUSDC;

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

  // Request new action type
  const requestNewActionType = async (actionType: string, usdcAmount: string) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      const amount = parseUnits(usdcAmount, 18); // MockUSDC has 18 decimals
      
      // First approve USDC spending
      await writeContract({
        address: usdcAddress as `0x${string}`,
        abi: MockUSDCABI.abi,
        functionName: 'approve',
        args: [humanOSAddress, amount],
      });

      // Wait for approval confirmation
      // Then call requestNewActionType
      await writeContract({
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'requestNewActionType',
        args: [actionType, amount],
      });

      toast.success('Action type created successfully!');
    } catch (error) {
      console.error('Error creating action type:', error);
      toast.error('Failed to create action type');
    }
  };

  // Submit video
  const submitVideo = async (actionType: string, videoHash: string) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      const stakeAmount = parseUnits('10', 18); // 10 USDC stake
      
      // First approve USDC spending
      await writeContract({
        address: usdcAddress as `0x${string}`,
        abi: MockUSDCABI.abi,
        functionName: 'approve',
        args: [humanOSAddress, stakeAmount],
      });

      // Then submit video
      await writeContract({
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'submitVideo',
        args: [actionType, videoHash],
      });

      toast.success('Video submitted successfully!');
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

  // Claim token
  const claimToken = async (submissionId: number) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      await writeContract({
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'claimToken',
        args: [submissionId],
      });

      toast.success('Token claimed successfully!');
    } catch (error) {
      console.error('Error claiming token:', error);
      toast.error('Failed to claim token');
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

  // Get token price
  const getTokenPrice = async (actionType: string) => {
    if (!humanOSAddress) return '0';
    
    try {
      const result = await readContract(config, {
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'getTokenPrice',
        args: [actionType],
      });
      return formatUnits(result as bigint, 18); // MockUSDC decimals
    } catch (error) {
      console.error('Error getting token price:', error);
      return '0';
    }
  };

  // Get funding amount from liquidity pool reserves
  const getFundingAmount = async (actionType: string) => {
    if (!humanOSAddress) return '0';
    
    try {
      // Get the liquidity pool address
      const liquidityPool = await readContract(config, {
        address: humanOSAddress as `0x${string}`,
        abi: HumanOSABI.abi,
        functionName: 'liquidityPools',
        args: [actionType],
      });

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
  };

  // Load available action types from the contract
  const loadActionTypes = useCallback(async () => {
    if (!humanOSAddress) return;

    try {
      const actionTypesSet = new Set<string>();
      const totalSubmissions = Number(nextSubmissionId) || 0;

      // Get action types from all submissions - this is our primary source of truth
      for (let i = 0; i < totalSubmissions; i++) {
        try {
          const submission = await readContract(config, {
            address: humanOSAddress as `0x${string}`,
            abi: HumanOSABI.abi,
            functionName: 'submissions',
            args: [i],
          });

          if (submission && submission[5]) {
            actionTypesSet.add(submission[5]); // actionType is at index 5
          }
        } catch (err) {
          continue;
        }
      }

      // Additional discovery: Use a more systematic approach to find all action types
      // Since we can't easily enumerate all mapping keys, we'll query for action types
      // that might exist but don't have submissions yet
      console.log('Discovering additional action types from contract...');
      
      // Test if specific action types exist by querying the contract directly
      // This will help us understand what's actually in the contract
      try {
        console.log('Testing for specific action types...');
        
        // Test for 'dancing' since you said it was created successfully
        const dancingResult = await readContract(config, {
          address: humanOSAddress as `0x${string}`,
          abi: HumanOSABI.abi,
          functionName: 'actionTokens',
          args: ['dancing'],
        });
        console.log('Dancing token address:', dancingResult);
        
        // Test for 'use_mouse' from deployment
        const useMouseResult = await readContract(config, {
          address: humanOSAddress as `0x${string}`,
          abi: HumanOSABI.abi,
          functionName: 'actionTokens',
          args: ['use_mouse'],
        });
        console.log('Use_mouse token address:', useMouseResult);
        
        // Add any that exist
        if (dancingResult && dancingResult !== '0x0000000000000000000000000000000000000000') {
          actionTypesSet.add('dancing');
          console.log('✅ Dancing exists in contract');
        }
        
        if (useMouseResult && useMouseResult !== '0x0000000000000000000000000000000000000000') {
          actionTypesSet.add('use_mouse');
          console.log('✅ Use_mouse exists in contract');
        }
        
      } catch (testError) {
        console.log('Direct contract testing failed:', testError);
      }
      
      console.log(`Total discovered action types: ${actionTypesSet.size}`, Array.from(actionTypesSet));

      console.log('Found action types:', Array.from(actionTypesSet));

      // Load details for each action type
      const actionTypesData: ActionType[] = [];
      
      for (const actionTypeName of actionTypesSet) {
        try {
          // Get token address
          const tokenAddress = await readContract(config, {
            address: humanOSAddress as `0x${string}`,
            abi: HumanOSABI.abi,
            functionName: 'actionTokens',
            args: [actionTypeName],
          });

          // Get liquidity pool
          const liquidityPool = await readContract(config, {
            address: humanOSAddress as `0x${string}`,
            abi: HumanOSABI.abi,
            functionName: 'liquidityPools',
            args: [actionTypeName],
          });

          // Get requester
          const requester = await readContract(config, {
            address: humanOSAddress as `0x${string}`,
            abi: HumanOSABI.abi,
            functionName: 'actionRequesters',
            args: [actionTypeName],
          });

          // Get token price
          const price = await getTokenPrice(actionTypeName);

          // Get funding amount from liquidity pool
          const fundingAmount = await getFundingAmount(actionTypeName);

          // Count total videos for this action type
          let totalVideos = 0;
          for (let i = 0; i < totalSubmissions; i++) {
            try {
              const submission = await readContract(config, {
                address: humanOSAddress as `0x${string}`,
                abi: HumanOSABI.abi,
                functionName: 'submissions',
                args: [i],
              });
              if (submission && submission[5] === actionTypeName) {
                totalVideos++;
              }
            } catch (err) {
              continue;
            }
          }

          if (tokenAddress && tokenAddress !== '0x0000000000000000000000000000000000000000') {
            actionTypesData.push({
              name: actionTypeName,
              tokenAddress: tokenAddress as string,
              liquidityPool: liquidityPool as string,
              requester: requester as string,
              price,
              totalVideos,
              fundingAmount,
            });
          }
        } catch (err) {
          console.error(`Error loading action type ${actionTypeName}:`, err);
          continue;
        }
      }

      console.log('Loaded action types data:', actionTypesData);
      setActionTypes(actionTypesData);
    } catch (error) {
      console.error('Error loading action types:', error);
    }
  }, [humanOSAddress, nextSubmissionId, getFundingAmount, getTokenPrice]);

  // Load all submissions from the contract
  const loadAllSubmissions = useCallback(async () => {
    if (!humanOSAddress || !nextSubmissionId) return;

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
            submissions.push({
              id: i,
              submitter: submission[0],        // address submitter
              actionType: submission[5],       // string actionType (index 5)
              videoHash: submission[6],        // string videoHash (index 6)
              stakeAmount: formatUnits(submission[2], 18), // uint256 stakeAmount
              challengeDeadline: Number(submission[3]),   // uint256 challengeDeadline
              challenged: submission[7],       // bool challenged (index 7)
              challenger: submission[1],       // address challenger
              challengerStake: formatUnits(submission[4], 18), // uint256 challengerStake
              resolved: submission[8],         // bool resolved (index 8)
              tokenMinted: submission[9],      // bool tokenMinted (index 9)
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
            submissions.push({
              id: i,
              submitter: submission[0],        // address submitter
              actionType: submission[5],       // string actionType (index 5)
              videoHash: submission[6],        // string videoHash (index 6)
              stakeAmount: formatUnits(submission[2], 18), // uint256 stakeAmount
              challengeDeadline: Number(submission[3]),   // uint256 challengeDeadline
              challenged: submission[7],       // bool challenged (index 7)
              challenger: submission[1],       // address challenger
              challengerStake: formatUnits(submission[4], 18), // uint256 challengerStake
              resolved: submission[8],         // bool resolved (index 8)
              tokenMinted: submission[9],      // bool tokenMinted (index 9)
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

  // Format USDC balance for display
  const formatUSDCBalance = () => {
    if (!usdcBalance) return '0';
    const formatted = formatUnits(usdcBalance as bigint, 18);
    return formatUSDCAmount(formatted);
  };

  useEffect(() => {
    if (humanOSAddress) {
      loadActionTypes();
      loadAllSubmissions();
    }
  }, [nextSubmissionId, humanOSAddress, loadActionTypes, loadAllSubmissions]);

  useEffect(() => {
    if (address && nextSubmissionId) {
      loadUserSubmissions();
    }
  }, [address, nextSubmissionId, loadUserSubmissions]);

  useEffect(() => {
    if (isConfirmed) {
      // Reload data after successful transaction
      loadActionTypes();
      loadUserSubmissions();
      loadAllSubmissions();
    }
  }, [isConfirmed, loadActionTypes, loadUserSubmissions, loadAllSubmissions]);

  return {
    // State
    actionTypes,
    userSubmissions,
    allSubmissions,
    pendingChallenges,
    usdcBalance: formatUSDCBalance(),
    
    // Transaction state
    isPending,
    isConfirming,
    isConfirmed,
    error,
    
    // Functions
    requestNewActionType,
    submitVideo,
    challengeSubmission,
    claimToken,
    purchaseVideoAccess,
    resolveChallenge,
    withdrawProtocolFees,
    getTokenPrice,
    loadUserSubmissions,
    loadActionTypes,
  };
};

