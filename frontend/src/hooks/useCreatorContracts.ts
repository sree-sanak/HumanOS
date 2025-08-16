import { useContracts } from './useContracts';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits } from 'viem';

export function useCreatorContracts() {
  const { addresses, abis } = useContracts();
  const { address, isConnected } = useAccount();
  const { writeContract, data: writeData, isPending } = useWriteContract();

  // Read USDC allowance for staking
  const { data: usdcAllowance } = useReadContract({
    address: addresses.MockUSDC,
    abi: abis.MockUSDC,
    functionName: 'allowance',
    args: [address || '0x0', addresses.HumanOS],
    query: { enabled: !!address }
  });

  // Read USDC balance
  const { data: usdcBalance } = useReadContract({
    address: addresses.MockUSDC,
    abi: abis.MockUSDC,
    functionName: 'balanceOf',
    args: [address || '0x0'],
    query: { enabled: !!address }
  });

  // Submit video with contract interaction
  const submitVideoToContract = async (actionType: string, videoHash: string) => {
    if (!isConnected) {
      throw new Error('Wallet not connected');
    }

    const stakeAmount = parseUnits('10', 18); // 10 USDC

    // Check if we need to approve USDC first
    if (!usdcAllowance || usdcAllowance < stakeAmount) {
      await writeContract({
        address: addresses.MockUSDC,
        abi: abis.MockUSDC,
        functionName: 'approve',
        args: [addresses.HumanOS, stakeAmount],
      });
      throw new Error('APPROVAL_REQUIRED');
    }

    // Submit video
    await writeContract({
      address: addresses.HumanOS,
      abi: abis.HumanOS,
      functionName: 'submitVideo',
      args: [actionType, videoHash],
    });
  };

  // Claim token after challenge period
  const claimToken = async (submissionId: number) => {
    if (!isConnected) {
      throw new Error('Wallet not connected');
    }

    await writeContract({
      address: addresses.HumanOS,
      abi: abis.HumanOS,
      functionName: 'claimToken',
      args: [submissionId],
    });
  };

  // Challenge a submission
  const challengeSubmission = async (submissionId: number) => {
    if (!isConnected) {
      throw new Error('Wallet not connected');
    }

    const challengeStake = parseUnits('15', 18); // 15 USDC

    // Check if we need to approve USDC first
    if (!usdcAllowance || usdcAllowance < challengeStake) {
      await writeContract({
        address: addresses.MockUSDC,
        abi: abis.MockUSDC,
        functionName: 'approve',
        args: [addresses.HumanOS, challengeStake],
      });
      throw new Error('APPROVAL_REQUIRED');
    }

    await writeContract({
      address: addresses.HumanOS,
      abi: abis.HumanOS,
      functionName: 'challengeSubmission',
      args: [submissionId],
    });
  };

  return {
    addresses,
    abis,
    isConnected,
    usdcAllowance,
    usdcBalance,
    submitVideoToContract,
    claimToken,
    challengeSubmission,
    isPending,
    writeData
  };
}
