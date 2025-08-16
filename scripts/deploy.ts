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

  // Seed the system with initial data
  console.log("\n🌱 Seeding system with initial data...");
  
  // Give deployer some MockUSDC for testing
  const usdcAmount = ethers.parseUnits("1000", 18); // 1000 USDC
  await mockUSDC.mint(deployer.address, usdcAmount);
  console.log(`✅ Minted ${ethers.formatUnits(usdcAmount, 18)} USDC to deployer`);

  // Define action types based on the video files we have
  const actionTypes = [
    {
      name: "cap_bottle",
      description: "Capping a bottle", 
      fundingAmount: ethers.parseUnits("200", 18), // 200 USDC
      videoHash: "QmCapBottleHashExample123" // Placeholder for the cap_bottle.mp4 video
    },
    {
      name: "uncap_pen", 
      description: "Uncapping a pen",
      fundingAmount: ethers.parseUnits("150", 18), // 150 USDC
      videoHash: "QmUncapPenHashExample456" // Placeholder for the uncap_pen.mp4 video
    },
    {
      name: "use_mouse",
      description: "Using a computer mouse", 
      fundingAmount: ethers.parseUnits("100", 18), // 100 USDC
      videoHash: "QmUseMouseHashExample789" // Placeholder for the use_mouse.mp4 video
    }
  ];

  // Approve HumanOS to spend USDC for action type creation
  const totalFunding = actionTypes.reduce((sum, action) => sum + action.fundingAmount, 0n);
  await mockUSDC.approve(humanOSAddress, totalFunding);
  console.log(`✅ Approved ${ethers.formatUnits(totalFunding, 18)} USDC for HumanOS`);

  // Create action types
  for (const actionType of actionTypes) {
    try {
      console.log(`  📝 Creating action type: ${actionType.name}`);
      const tx = await humanOS.requestNewActionType(actionType.name, actionType.fundingAmount);
      await tx.wait();
      console.log(`  ✅ ${actionType.name} - funded with ${ethers.formatUnits(actionType.fundingAmount, 18)} USDC`);
    } catch (error) {
      console.log(`  ❌ Failed to create ${actionType.name}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Submit some initial videos to demonstrate the system
  console.log("\n📹 Submitting initial video demonstrations...");
  
  // Submit videos for only 2 action types (leaving one without submissions for testing)
  const actionTypesToSubmit = actionTypes.slice(0, 2); // Only first 2 action types
  
  // Approve USDC for video submissions (10 USDC stake per submission)
  const stakePerSubmission = ethers.parseUnits("10", 18);
  const totalStakes = stakePerSubmission * BigInt(actionTypesToSubmit.length);
  await mockUSDC.approve(humanOSAddress, totalStakes);
  
  for (const actionType of actionTypesToSubmit) {
    try {
      console.log(`  📤 Submitting video for: ${actionType.name}`);
      const tx = await humanOS.submitVideo(actionType.name, actionType.videoHash);
      await tx.wait();
      console.log(`  ✅ Video submitted for ${actionType.name} (Hash: ${actionType.videoHash})`);
    } catch (error) {
      console.log(`  ❌ Failed to submit video for ${actionType.name}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  console.log("\n💾 System seeded successfully!");
  console.log("📋 Summary:");
  console.log(`  • Created ${actionTypes.length} action types`);
  console.log(`  • Submitted ${actionTypesToSubmit.length} demo videos`);
  console.log(`  • Total funding: ${ethers.formatUnits(totalFunding, 18)} USDC`);
  console.log(`  • Videos will be claimable after 24-hour challenge period`);
  console.log(`  • Action type "${actionTypes[2].name}" has no submissions (available for creators)`);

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