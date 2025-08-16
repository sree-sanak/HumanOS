import { hardhat, baseSepolia, flowTestnet } from 'viem/chains';

export const SUPPORTED_NETWORKS = [hardhat, baseSepolia, flowTestnet];

export const NETWORK_CONFIG = {
  [hardhat.id]: { name: 'Hardhat (Localhost)', chain: hardhat, key: 'localhost' },
  [baseSepolia.id]: { name: 'Base Sepolia', chain: baseSepolia, key: 'baseSepolia' },
  [flowTestnet.id]: { name: 'Flow Testnet', chain: flowTestnet, key: 'flowTestnet' },
} as const;

export function getNetworkName(chainId: number): string {
  return NETWORK_CONFIG[chainId]?.key || 'localhost';
}

export function getNetworkDisplayName(chainId: number): string {
  return NETWORK_CONFIG[chainId]?.name || 'Unknown Network';
}