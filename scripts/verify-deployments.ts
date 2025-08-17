import { ethers, network } from "hardhat";
import * as fs from "fs";

interface DeploymentState {
  chainId: number;
  timestamp: string;
  deployer: string;
  contracts: { [key: string]: string };
}

interface DeploymentConfig {
  [networkName: string]: DeploymentState;
}

async function isContractDeployed(address: string): Promise<boolean> {
  try {
    const code = await ethers.provider.getCode(address);
    return code !== '0x';
  } catch (error) {
    return false;
  }
}

async function verifyDeployments() {
  const networkName = network.name;
  console.log(`🔍 Verifying deployments on ${networkName}...`);

  // Load deployment state
  const filename = './frontend/src/contracts/deployments.json';
  if (!fs.existsSync(filename)) {
    console.log(`❌ No deployments file found at ${filename}`);
    return;
  }

  const deployments: DeploymentConfig = JSON.parse(fs.readFileSync(filename, 'utf8'));
  const networkDeployment = deployments[networkName];

  if (!networkDeployment) {
    console.log(`❌ No deployments found for network: ${networkName}`);
    return;
  }

  console.log(`📅 Deployment timestamp: ${networkDeployment.timestamp}`);
  console.log(`🔐 Deployer: ${networkDeployment.deployer}`);
  console.log(`⛓️  Chain ID: ${networkDeployment.chainId}\n`);

  let allValid = true;
  const contractsToCheck = ['MockUSDC', 'WETH', 'UniswapV2Factory', 'UniswapV2Router02', 'HumanOS'];

  for (const contractName of contractsToCheck) {
    const address = networkDeployment.contracts[contractName];
    if (!address) {
      console.log(`❌ ${contractName}: Not deployed`);
      allValid = false;
      continue;
    }

    const isDeployed = await isContractDeployed(address);
    if (isDeployed) {
      console.log(`✅ ${contractName}: ${address} (deployed)`);
    } else {
      console.log(`❌ ${contractName}: ${address} (not found on chain)`);
      allValid = false;
    }
  }

  console.log(`\n${allValid ? '✅' : '❌'} Deployment verification ${allValid ? 'passed' : 'failed'}`);
  
  if (allValid) {
    console.log(`🎉 All contracts are properly deployed on ${networkName}`);
  } else {
    console.log(`⚠️  Some contracts are missing or invalid. Run deployment again to fix.`);
  }
}

verifyDeployments()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Verification failed:", error);
    process.exit(1);
  });