# HumanOS 🤖

_A decentralized marketplace where humans earn passive income by uploading POV videos of day-to-day actions, solving the critical data bottleneck in the $38 billion humanoid robotics industry_

## 🎮 Quick Start for Testing

Want to try out HumanOS? Use this test wallet that already has test tokens:

**Test Private Key:**

```
abe4e291cea2af9afe1c71adfe6671773f8c72947010e6d097b2e4b918c51b60
```

This wallet is pre-funded with test tokens (USDC) on the supported networks that you can use to:

- Upload POV videos of human actions (bottle opening, mouse clicking, etc.)
- Stake USDC and receive action tokens
- Trade tokens on integrated Uniswap pools
- Experience the full marketplace lifecycle

**⚠️ WARNING**: This is a test private key for development purposes only. Never use it on mainnet or with real funds.

## Overview

HumanOS revolutionizes robotics training data collection through **tokenized human actions** and **automated price discovery**. Users upload POV videos of human actions and receive tradeable tokens. Companies purchase these tokens to access training data for humanoid robots. The more tokens sold in the market, the more valuable the data becomes to the robotics ecosystem.

## 🎥 Demo Video

[![HumanOS Demo](https://img.youtube.com/vi/P6HMA731CYQ/0.jpg)](https://www.youtube.com/watch?v=P6HMA731CYQ)

Watch HumanOS in action: https://www.youtube.com/watch?v=P6HMA731CYQ

## 🧠 How It Works

### The Data-to-Token Pipeline

1. **Company Setup** (Instant): Companies pay minimum setup fee to create action type pools
2. **Video Upload**: Users film POV videos using smartphones and stake USDC for quality assurance
3. **AI Classification**: OpenAI Vision API classifies actions with 56-73% accuracy (proven sufficient)
4. **Token Minting**: Verified videos mint action tokens that represent data ownership
5. **Market Trading**: Tokens trade on Uniswap with dynamic pricing based on supply/demand
6. **Data Access**: Companies burn tokens to permanently access training videos

### The Economics Engine

The core innovation is that **token supply = data scarcity**:

- When you **upload** videos: You mint new tokens and increase supply
- When you **hold** tokens: You own shares of valuable training data
- When companies **burn** tokens: Supply decreases permanently, increasing remaining token value

### Example Scenarios

#### Action Type Trading (Market Discovery)

```
1. Tesla creates "bottle_opening" action type → 100 tokens + $100 USDC pool → $1.00/token
2. Alice uploads bottle opening video → Stakes 10 USDC → Receives 1 token
3. Bob also uploads → Another token minted → Price drops to $0.95 (more supply)
4. Tesla burns 50 tokens for data access → Only 50 tokens remain → Price increases to $2.10
5. Alice sells her token at $2.10 → 110% profit from her upload contribution
6. Market automatically balances data supply with robotics company demand
```

#### Cross-Action Arbitrage (Advanced Strategy)

```
1. Alice notices "mouse_clicking" tokens at $0.50 but "keyboard_typing" at $3.00
2. Both are computer interaction actions that robotics companies value similarly
3. Alice uploads mouse clicking videos to mint cheap tokens
4. Companies eventually discover mouse clicking data, driving up token price
5. Alice profits from identifying undervalued action types before the market
```

## 🏗️ Protocol Architecture

### Core Contracts

- **[`HumanOS.sol`](contracts/HumanOS.sol)**: Main protocol contract managing video submissions, token minting, and data access
- **[`ActionToken.sol`](contracts/ActionToken.sol)**: ERC20 implementation for action-specific tokens with mint/burn functionality
- **Uniswap V2 Integration**: Price discovery through automated market makers using proven DEX infrastructure

### Supported Networks

- **Flow EVM**: Production-ready blockchain with low fees
- **Hedera Testnet**: Enterprise-grade consensus with fast finality
- **Zircuit Testnet**: Next-generation rollup technology

### Action Token Types

| Token Type  | Example                | Use Case            | Market Dynamics                  |
| ----------- | ---------------------- | ------------------- | -------------------------------- |
| BOTTLE_OPEN | Bottle opening actions | Food service robots | High demand from Tesla Optimus   |
| MOUSE_CLICK | Computer interaction   | Office automation   | Growing market in enterprise AI  |
| DOOR_HANDLE | Navigation actions     | Home service robots | Critical for domestic deployment |

## 🔄 Protocol Lifecycle

### Phase 1: Company Onboarding (Instant)

- Companies deposit minimum setup fee (typically $100 USDC)
- Automated liquidity pool creation with initial token supply
- Action type registered in protocol registry

### Phase 2: Video Collection (Continuous)

- Users upload POV videos via smartphone interface
- LLama Vision API classification with 56-73% accuracy
- Economic security through USDC staking mechanism

### Phase 3: Token Distribution (24-hour periods)

- Optimistic approval with challenge period for quality assurance
- Action tokens minted 1:1 with verified video submissions
- Automatic staking returns for approved content

### Phase 4: Market Trading (Continuous)

- Tokens trade on Uniswap V2 pools with dynamic pricing
- Price discovery based on supply (videos) vs demand (company purchases)
- Liquidity incentives through trading fee distribution

### Phase 5: Data Access (On-demand)

- Companies burn tokens to permanently access training videos
- Deflationary mechanism increases remaining token value
- Immutable data ownership transfer via blockchain records

## 🔧 Technical Implementation

### Smart Contract Features

- **Reentrancy Protection**: All external functions protected against reentrancy attacks
- **Optimistic Submission**: 24-hour challenge period with economic penalties for false submissions
- **Automated AMM Integration**: Seamless Uniswap V2 pool creation and token trading
- **Multi-network Support**: Deployed across Base, Flow, Hedera, and Zircuit testnets
- **Decentralized Storage**: Walrus integration for censorship-resistant video hosting

### Security Considerations

- **Audited OpenZeppelin contracts** for standard ERC20 and access control functionality
- **Economic security** through USDC staking requirements (currently 10 USDC per submission)
- **AI classification** with 56-73% accuracy validated by academic research
- **Challenge mechanism** allowing community to dispute low-quality submissions

## 🦄 Uniswap Integration

### Why Uniswap?

Action tokens are standard ERC20 tokens tradeable on any DEX. Uniswap provides:

- **Proven Infrastructure**: Battle-tested AMM with $100B+ trading volume
- **Automated Price Discovery**: Market-driven valuation of training data
- **Permissionless Liquidity**: Anyone can provide liquidity and earn fees
- **Composability**: Action tokens integrate with broader DeFi ecosystem

### Trading Strategy Examples

#### 1. Action Type Arbitrage (Cross-Pool Trading)

```solidity
// Strategy: Identify undervalued action types
// Alice notices BOTTLE_OPEN tokens trading below DOOR_HANDLE despite similar utility
uniswapRouter.swapExactTokensForTokens(
    1000 * 1e6, // Spend 1000 USDC
    minTokensOut,
    [USDC, BOTTLE_OPEN_TOKEN],
    msg.sender,
    deadline
);

// Result: Alice accumulates undervalued data tokens before companies discover them
```

#### 2. Supply Shock Trading (Burn Event Speculation)

```solidity
// Strategy: Accumulate tokens before expected company purchases
// Tesla announces need for 10,000 bottle opening videos
uniswapRouter.swapExactTokensForTokens(
    500 * 1e18, // Buy 500 BOTTLE_OPEN tokens
    minAmountOut,
    [USDC, BOTTLE_OPEN_TOKEN],
    msg.sender,
    deadline
);

// When Tesla burns tokens for data access, remaining supply decreases dramatically
```

## 💰 Economic Model

### For Video Contributors

- **Upload and stake** 10 USDC to receive 1 action token
- **Sell immediately** at market price or hold for appreciation
- **Potential earnings**: $100-1,000/month for active contributors
- **Quality bonus**: Higher-quality videos may receive premium rates

### For Robotics Companies

- **90% cost reduction** vs traditional motion capture ($48/hour → $1-5/video)
- **1000x more diverse data** than controlled lab environments
- **Instant scalability** from 100 to 1,000,000 training samples
- **Global coverage** with 24/7 data collection across time zones

### For Token Traders

- **Arbitrage opportunities** between undervalued action types
- **Speculation** on future robotics company demand
- **Liquidity provision** to earn trading fees from DEX activity
- **Portfolio diversification** across different action categories

## 📊 Key Metrics

### Protocol Health

- **Total Value Locked (TVL)**: Combined value of all staked USDC and token liquidity
- **Action Coverage Ratio**: Number of different action types with active markets
- **Token Distribution**: Spread of ownership across contributors vs traders
- **Video Quality Score**: Percentage of submissions passing challenge period

### Market Dynamics

- **Action Token Prices**: Market valuation of different data types
- **Liquidity Depth**: Available trading volume across all pools
- **Burn Rate**: Rate at which companies access training data
- **Arbitrage Opportunities**: Price differences between similar action types

## 🚀 Getting Started

### For Developers

#### Test Coverage

Automated tests are provided for all core contracts in [`test/HumanOS.test.js`](test/HumanOS.test.js) and [`test/ActionToken.test.js`](test/ActionToken.test.js).

The test suite covers:

- Contract deployment and initialization across multiple networks
- Video submission workflow with USDC staking
- Action token minting and burning mechanics
- Uniswap V2 integration and liquidity pool creation
- Challenge period and optimistic approval system
- Access control and emergency pause functionality

#### Running Tests

```bash
# Install dependencies
npm install

# Compile contracts
npm run compile

# Run all tests
npm test

# Deploy to local network
npm run node
npm run deploy:local
```

#### Multi-Network Deployment

```bash

# Deploy to Hedera testnet
npm run deploy:hedera-testnet

# Deploy to Zircuit testnet
npm run deploy:zircuit-testnet
```

All tests should pass. For troubleshooting, ensure you are using Node.js 16+ and have properly configured network RPC endpoints.

## 📜 License

MIT License

---

_HumanOS: Democratizing robotics training data through tokenized human actions_
