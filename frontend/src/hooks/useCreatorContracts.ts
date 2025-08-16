import { useContracts } from './useContracts';
import { useUSDCApproval } from './useUSDCApproval';
import { useAccount, useWriteContract } from 'wagmi';
import { STAKE_AMOUNTS } from '@/config/constants';

export function useCreatorContracts() {
  const { addresses, abis } = useContracts();
  const { isConnected } = useAccount();
  const { writeContract, data: writeData, isPending } = useWriteContract();
  const { usdcAllowance, usdcBalance, checkAndApprove } = useUSDCApproval();

  // Submit video with contract interaction
  const submitVideoToContract = async (actionType: string, videoHash: string) => {
    const approved = await checkAndApprove(STAKE_AMOUNTS.VIDEO_SUBMISSION);
    if (!approved) return;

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
    const approved = await checkAndApprove(STAKE_AMOUNTS.CHALLENGE);
    if (!approved) return;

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
