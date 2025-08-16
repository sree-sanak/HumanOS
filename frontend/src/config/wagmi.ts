import { http, createConfig } from 'wagmi'
import { hardhat, baseSepolia } from 'wagmi/chains'
import { injected } from 'wagmi/connectors'

export const config = createConfig({
  chains: [hardhat, baseSepolia],
  connectors: [
    injected(),
  ],
  transports: {
    [hardhat.id]: http(),
    [baseSepolia.id]: http(),
  },
})

declare module 'wagmi' {
  interface Register {
    config: typeof config
  }
}