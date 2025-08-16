import { useAccount, useReadContract, useWriteContract } from 'wagmi';
import { useContracts } from './useContracts';
import { useToast } from './use-toast';
import { ERROR_MESSAGES } from '@/config/constants';

export function useUSDCApproval() {
  const { addresses, abis } = useContracts();
  const { address, isConnected } = useAccount();
  const { writeContract } = useWriteContract();
  const { toast } = useToast();

  const { data: usdcAllowance, refetch: refetchAllowance } = useReadContract({
    address: addresses.MockUSDC,
    abi: abis.MockUSDC,
    functionName: 'allowance',
    args: [address || '0x0', addresses.HumanOS],
    query: { enabled: !!address }
  });

  const { data: usdcBalance } = useReadContract({
    address: addresses.MockUSDC,
    abi: abis.MockUSDC,
    functionName: 'balanceOf',
    args: [address || '0x0'],
    query: { enabled: !!address }
  });

  const checkAndApprove = async (amount: bigint): Promise<boolean> => {
    if (!isConnected) {
      toast({
        title: "Wallet not connected",
        description: ERROR_MESSAGES.WALLET_NOT_CONNECTED,
        variant: "destructive",
      });
      return false;
    }

    if (!usdcAllowance || usdcAllowance < amount) {
      try {
        await writeContract({
          address: addresses.MockUSDC,
          abi: abis.MockUSDC,
          functionName: 'approve',
          args: [addresses.HumanOS, amount],
        });

        toast({
          title: "Approval required",
          description: ERROR_MESSAGES.INSUFFICIENT_ALLOWANCE,
        });
        return false;
      } catch (error) {
        console.error('Error approving USDC:', error);
        toast({
          title: "Approval failed",
          description: ERROR_MESSAGES.TRANSACTION_FAILED,
          variant: "destructive",
        });
        return false;
      }
    }

    return true;
  };

  return {
    usdcAllowance,
    usdcBalance,
    checkAndApprove,
    refetchAllowance,
    isConnected
  };
}