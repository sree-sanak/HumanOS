import { SUPPORTED_NETWORKS } from './networks';

export const privyConfig = {
  appId: import.meta.env.VITE_PRIVY_APP_ID || 'clpispdty00ycl80fpueukbhl',
  config: {
    appearance: {
      theme: 'light',
      accentColor: '#676FFF',
      logo: '/logo.png',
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
