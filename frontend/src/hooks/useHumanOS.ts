import { useState, useEffect } from 'react';
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt, useChainId } from 'wagmi';
import { parseUnits, formatUnits } from 'viem';
import { toast } from 'sonner';
import { readContract } from '@wagmi/core';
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
  const [pendingChallenges, setPendingChallenges] = useState<any[]>([]);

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
      const amount = parseUnits(usdcAmount, 6); // USDC has 6 decimals
      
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
      const stakeAmount = parseUnits('10', 6); // 10 USDC stake
      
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
      const challengeStake = parseUnits('15', 6); // 15 USDC stake
      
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
      const amount = parseUnits(usdcAmount, 6);
      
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
      return formatUnits(result as bigint, 6); // USDC decimals
    } catch (error) {
      console.error('Error getting token price:', error);
      return '0';
    }
  };

  // Load submissions for current user
  const loadUserSubmissions = async () => {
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
            submissions.push({
              id: i,
              submitter: submission[0],
              actionType: submission[7],
              videoHash: submission[8],
              stakeAmount: formatUnits(submission[2], 6),
              challengeDeadline: Number(submission[3]),
              challenged: submission[9],
              challenger: submission[1],
              challengerStake: formatUnits(submission[4], 6),
              resolved: submission[10],
              tokenMinted: submission[11],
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
  };

  // Format USDC balance for display
  const formatUSDCBalance = () => {
    if (!usdcBalance) return '0';
    return formatUnits(usdcBalance as bigint, 6);
  };

  useEffect(() => {
    if (address && nextSubmissionId) {
      loadUserSubmissions();
    }
  }, [address, nextSubmissionId]);

  useEffect(() => {
    if (isConfirmed) {
      // Reload data after successful transaction
      loadUserSubmissions();
    }
  }, [isConfirmed]);

  return {
    // State
    actionTypes,
    userSubmissions,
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
  };
};

