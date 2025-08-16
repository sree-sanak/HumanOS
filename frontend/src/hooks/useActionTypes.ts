import { useState, useEffect } from 'react';
import { useContracts } from './useContracts';
import { usePublicClient } from 'wagmi';
import { getContract } from 'viem';

export interface ActionType {
  name: string;
  tokenAddress: string;
  tokenPrice: string;
  requester: string;
  liquidityPool: string;
}

export function useActionTypes() {
  const [actionTypes, setActionTypes] = useState<ActionType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const { addresses, abis } = useContracts();
  const publicClient = usePublicClient();

  useEffect(() => {
    async function fetchActionTypes() {
      if (!publicClient) return;
      
      try {
        setIsLoading(true);
        setError(null);

        // Get the HumanOS contract
        const humanOSContract = getContract({
          address: addresses.HumanOS,
          abi: abis.HumanOS,
          client: publicClient,
        });

        // Get all ActionTypeRequested events to find created action types
        const events = await publicClient.getLogs({
          address: addresses.HumanOS,
          event: {
            type: 'event',
            name: 'ActionTypeRequested',
            inputs: [
              { type: 'string', name: 'actionType', indexed: false },
              { type: 'address', name: 'requester', indexed: false },
              { type: 'uint256', name: 'fee', indexed: false }
            ]
          },
          fromBlock: 'earliest',
          toBlock: 'latest'
        });

        // For each action type, get additional details
        const actionTypesData: ActionType[] = [];
        
        for (const event of events) {
          const [actionTypeName, requester] = event.args as [string, string, bigint];
          
          try {
            // Get token address for this action type
            const tokenAddress = await humanOSContract.read.actionTokens([actionTypeName]) as string;
            
            // Get liquidity pool address
            const liquidityPool = await humanOSContract.read.liquidityPools([actionTypeName]) as string;
            
            // Get current token price
            const tokenPriceWei = await humanOSContract.read.getTokenPrice([actionTypeName]) as bigint;
            const tokenPrice = tokenPriceWei ? `${(Number(tokenPriceWei) / 1e18).toFixed(2)} USDC` : '0 USDC';
            
            // Only add if token address exists (action type was successfully created)
            if (tokenAddress && tokenAddress !== '0x0000000000000000000000000000000000000000') {
              actionTypesData.push({
                name: actionTypeName,
                tokenAddress,
                tokenPrice,
                requester,
                liquidityPool
              });
            }
          } catch (err) {
            console.warn(`Failed to fetch details for action type ${actionTypeName}:`, err);
          }
        }

        setActionTypes(actionTypesData);
      } catch (err) {
        console.error('Error fetching action types:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch action types');
      } finally {
        setIsLoading(false);
      }
    }

    fetchActionTypes();
  }, [publicClient, addresses.HumanOS, abis.HumanOS]);

  const refreshActionTypes = () => {
    if (publicClient) {
      setIsLoading(true);
      // Re-run the effect by setting a dummy state change
      setActionTypes([]);
    }
  };

  return {
    actionTypes,
    isLoading,
    error,
    refreshActionTypes
  };
}