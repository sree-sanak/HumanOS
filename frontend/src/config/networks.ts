import { hardhat } from 'viem/chains';

// Define custom chains for Hedera and Zircuit
export const hederaTestnet = {
  id: 296,
  name: 'Hedera Testnet',
  network: 'hedera-testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'HBAR',
    symbol: 'HBAR',
  },
  rpcUrls: {
    default: {
      http: ['https://testnet.hashio.io/api'],
    },
    public: {
      http: ['https://testnet.hashio.io/api'],
    },
  },
  blockExplorers: {
    default: { name: 'HashScan', url: 'https://hashscan.io/testnet' },
  },
} as const;

export const zircuitTestnet = {
  id: 48898,
  name: 'Zircuit Testnet',
  network: 'zircuit-testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'ETH',
    symbol: 'ETH',
  },
  rpcUrls: {
    default: {
      http: ['https://garfield-testnet.zircuit.com/'],
    },
    public: {
      http: ['https://garfield-testnet.zircuit.com/'],
    },
  },
  blockExplorers: {
    default: { name: 'Zircuit Explorer', url: 'https://explorer.garfield-testnet.zircuit.com/' },
  },
} as const;

// Custom hardhat configuration with correct RPC URL for port 8080
const customHardhat = {
  ...hardhat,
  rpcUrls: {
    default: {
      http: ['http://localhost:8080'],
    },
    public: {
      http: ['http://localhost:8080'],
    },
  },
} as const;

export const SUPPORTED_NETWORKS = [customHardhat, hederaTestnet, zircuitTestnet];

export const NETWORK_CONFIG = {
  [customHardhat.id]: { name: 'Hardhat (Localhost)', chain: customHardhat, key: 'localhost' },
  [hederaTestnet.id]: { name: 'Hedera Testnet', chain: hederaTestnet, key: 'hederaTestnet' },
  [zircuitTestnet.id]: { name: 'Zircuit Testnet', chain: zircuitTestnet, key: 'zircuitTestnet' },
} as const;

export function getNetworkName(chainId: number): string {
  return NETWORK_CONFIG[chainId]?.key || 'localhost';
}

export function getNetworkDisplayName(chainId: number): string {
  return NETWORK_CONFIG[chainId]?.name || 'Unknown Network';
}