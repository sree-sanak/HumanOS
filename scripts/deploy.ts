import { ethers, network } from "hardhat";

function getContractPath(contractName: string): string {
  const paths: { [key: string]: string } = {
    'HumanOS': '',
    'ActionToken': '',
    'MockUSDC': 'mocks',
    'WETH': 'uniswap_contracts',
    'UniswapV2Factory': 'uniswap_contracts',
    'UniswapV2Router02': 'uniswap_contracts'
  };
  return paths[contractName] || '';
}

async function main() {
  const networkName = network.name;
  console.log(`🚀 Deploying HumanOS to ${networkName}`);
  
  const [deployer] = await ethers.getSigners();
  console.log(`📝 Deployer: ${deployer.address}`);
  console.log(`💰 Balance: ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH`);

  // Deploy all contracts (MockUSDC, WETH, UniswapV2Factory, UniswapV2Router02, HumanOS)
  console.log("\n📦 Deploying contracts...");

  const MockUSDC = await ethers.getContractFactory("MockUSDC");
  const mockUSDC = await MockUSDC.deploy();
  await mockUSDC.waitForDeployment();
  const mockUSDCAddress = await mockUSDC.getAddress();
  console.log(`✅ MockUSDC: ${mockUSDCAddress}`);

  const WETH = await ethers.getContractFactory("WETH");
  const weth = await WETH.deploy();
  await weth.waitForDeployment();
  const wethAddress = await weth.getAddress();
  console.log(`✅ WETH: ${wethAddress}`);

  const UniswapV2Factory = await ethers.getContractFactory("UniswapV2Factory");
  const factory = await UniswapV2Factory.deploy(deployer.address);
  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();
  console.log(`✅ UniswapV2Factory: ${factoryAddress}`);

  const UniswapV2Router02 = await ethers.getContractFactory("UniswapV2Router02");
  const router = await UniswapV2Router02.deploy(factoryAddress, wethAddress);
  await router.waitForDeployment();
  const routerAddress = await router.getAddress();
  console.log(`✅ UniswapV2Router02: ${routerAddress}`);

  const HumanOS = await ethers.getContractFactory("HumanOS");
  const humanOS = await HumanOS.deploy(factoryAddress, routerAddress, mockUSDCAddress);
  await humanOS.waitForDeployment();
  const humanOSAddress = await humanOS.getAddress();
  console.log(`✅ HumanOS: ${humanOSAddress}`);

  // Save addresses to frontend deployments.json file
  const fs = require('fs');
  const frontendDir = './frontend/src/contracts';
  if (!fs.existsSync(frontendDir)) {
    fs.mkdirSync(frontendDir, { recursive: true });
  }
  const filename = `${frontendDir}/deployments.json`;
  
  // Read existing deployments or create empty object
  let allDeployments: any = {};
  try {
    if (fs.existsSync(filename)) {
      allDeployments = JSON.parse(fs.readFileSync(filename, 'utf8'));
    }
  } catch (error) {
    console.log('Creating new deployments.json file');
  }

  // Add current deployment  
  const chainId = network.config.chainId || Number((await ethers.provider.getNetwork()).chainId);
  allDeployments[networkName] = {
    chainId: Number(chainId),
    timestamp: new Date().toISOString(),
    deployer: deployer.address,
    contracts: {
      MockUSDC: mockUSDCAddress,
      WETH: wethAddress,
      UniswapV2Factory: factoryAddress,
      UniswapV2Router02: routerAddress,
      HumanOS: humanOSAddress
    }
  };
  
  fs.writeFileSync(filename, JSON.stringify(allDeployments, null, 2));
  console.log(`\n💾 Updated ${filename}`);

  // Copy deployments and ABIs to frontend
  try {
    const frontendDir = './frontend/src/contracts';
    if (!fs.existsSync(frontendDir)) {
      fs.mkdirSync(frontendDir, { recursive: true });
    }

    // deployments.json already saved to frontend location
    
    // Copy contract ABIs to frontend
    const contractsToCopy = ['HumanOS', 'ActionToken', 'MockUSDC', 'WETH', 'UniswapV2Factory', 'UniswapV2Router02'];
    
    contractsToCopy.forEach(contractName => {
      const subPath = getContractPath(contractName);
      const artifactPath = subPath 
        ? `./artifacts/contracts/${subPath}/${contractName}.sol/${contractName}.json`
        : `./artifacts/contracts/${contractName}.sol/${contractName}.json`;
        
      if (fs.existsSync(artifactPath)) {
        const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
        const abiData = {
          contractName,
          abi: artifact.abi
        };
        fs.writeFileSync(`${frontendDir}/${contractName}.json`, JSON.stringify(abiData, null, 2));
        console.log(`  ✅ ${contractName}.json`);
      } else {
        console.log(`  ❌ ${contractName}.json (not found at ${artifactPath})`);
      }
    });
    
    console.log(`📱 Copied contracts to frontend/src/contracts/`);
  } catch (error) {
    console.log(`⚠️ Could not copy to frontend: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  // Show verification commands for testnet
  if (networkName === "baseSepolia") {
    console.log("\n🔍 Verify contracts with:");
    console.log(`npx hardhat verify --network baseSepolia ${mockUSDCAddress}`);
    console.log(`npx hardhat verify --network baseSepolia ${wethAddress}`);
    console.log(`npx hardhat verify --network baseSepolia ${factoryAddress} "${deployer.address}"`);
    console.log(`npx hardhat verify --network baseSepolia ${routerAddress} "${factoryAddress}" "${wethAddress}"`);
    console.log(`npx hardhat verify --network baseSepolia ${humanOSAddress} "${factoryAddress}" "${routerAddress}" "${mockUSDCAddress}"`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });