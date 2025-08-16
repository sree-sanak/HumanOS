import { SUPPORTED_NETWORKS } from './networks';

export const privyConfig = {
  appId: import.meta.env.VITE_PRIVY_APP_ID || 'YOUR_PRIVY_APP_ID',
  config: {
    appearance: {
      theme: 'light',
      accentColor: '#676FFF',
      logo: '/favicon.ico',
    },
    loginMethods: ['email', 'wallet', 'google', 'twitter'],
    embeddedWallets: {
      createOnLogin: 'users-without-wallets',
      requireUserPasswordOnCreate: false,
    },
    defaultChain: SUPPORTED_NETWORKS[0],
    supportedChains: SUPPORTED_NETWORKS,
  },
};