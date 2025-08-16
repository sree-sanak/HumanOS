import { useChainId } from 'wagmi';
import deployments from '../contracts/deployments.json';
import HumanOSABI from '../contracts/HumanOS.json';
import ActionTokenABI from '../contracts/ActionToken.json';
import MockUSDCABI from '../contracts/MockUSDC.json';

export function getContracts(networkName: string = 'localhost') {
  const deployment = deployments[networkName as keyof typeof deployments];
  
  if (!deployment) {
    throw new Error(`No deployment found for network: ${networkName}`);
  }

  return {
    // Contract addresses
    addresses: {
      HumanOS: deployment.contracts.HumanOS as `0x${string}`,
      MockUSDC: deployment.contracts.MockUSDC as `0x${string}`,
      WETH: deployment.contracts.WETH as `0x${string}`,
      UniswapV2Factory: deployment.contracts.UniswapV2Factory as `0x${string}`,
      UniswapV2Router02: deployment.contracts.UniswapV2Router02 as `0x${string}`,
    },
    
    // Contract ABIs
    abis: {
      HumanOS: HumanOSABI.abi,
      ActionToken: ActionTokenABI.abi,
      MockUSDC: MockUSDCABI.abi,
    },
    
    // Network info
    chainId: deployment.chainId,
    deployer: deployment.deployer,
    timestamp: deployment.timestamp
  };
}

// Hook to get contracts for current network
export function useContracts() {
  const chainId = useChainId();
  const networkName = getNetworkName(chainId);
  return getContracts(networkName);
}

// Helper to get network name from chain ID
export function getNetworkName(chainId: number): string {
  const networks: { [key: number]: string } = {
    31337: 'localhost',
    84532: 'baseSepolia'
  };
  return networks[chainId] || 'localhost';
}

// Example usage in your components:
/*
import { getContracts } from './hooks/useContracts';
import { useReadContract, useWriteContract } from 'wagmi';

function MyComponent() {
  const { addresses, abis } = getContracts('localhost');
  
  // Read from contract
  const { data: tokenPrice } = useReadContract({
    address: addresses.HumanOS,
    abi: abis.HumanOS,
    functionName: 'getTokenPrice',
    args: ['walkingData']
  });
  
  // Write to contract
  const { writeContract } = useWriteContract();
  
  const submitVideo = () => {
    writeContract({
      address: addresses.HumanOS,
      abi: abis.HumanOS,
      functionName: 'submitVideo',
      args: ['walkingData', 'video-hash-123']
    });
  };
  
  return <div>Token Price: {tokenPrice}</div>;
}
*/