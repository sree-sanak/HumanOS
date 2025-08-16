import { http, createConfig } from 'wagmi'
import { SUPPORTED_NETWORKS } from './networks'
import { injected } from 'wagmi/connectors'

export const config = createConfig({
  chains: SUPPORTED_NETWORKS,
  connectors: [
    injected(),
  ],
  transports: Object.fromEntries(
    SUPPORTED_NETWORKS.map(chain => [chain.id, http()])
  ),
})

declare module 'wagmi' {
  interface Register {
    config: typeof config
  }
}