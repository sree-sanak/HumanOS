import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

function getContractPath(contractName: string): string {
  const paths: { [key: string]: string } = {
    'HumanOS': '',
    'ActionToken': '',
    'UMAVideoVerifier': '',
    'MockUSDC': 'mocks',
    'MockUMA': 'uma_mocks',
    'MockOptimisticOracle': 'uma_mocks',
    'WETH': 'uniswap_contracts',
    'UniswapV2Factory': 'uniswap_contracts',
    'UniswapV2Router02': 'uniswap_contracts'
  };
  return paths[contractName] || '';
}

async function uploadVideosToWalrus(deployer: string, actionTypesToSubmit: string[]) {
  console.log("\n📹 Uploading videos to Walrus for submitted action types...");
  const mediaDir = path.join(__dirname, '../media');

  // Only upload videos for action types that will be submitted
  const allVideoFiles = [
    { file: 'cap_bottle.mp4', actionName: 'cap_bottle' },
    { file: 'uncap_pen.mp4', actionName: 'uncap_pen' },
    { file: 'use_mouse.mp4', actionName: 'use_mouse' }
  ];
  const videoFiles = allVideoFiles.filter(video => actionTypesToSubmit.includes(video.actionName));

  const videoHashes: { [key: string]: string } = {};
  const publisher = 'https://publisher.walrus-testnet.walrus.space';

  for (const { file, actionName } of videoFiles) {
    const filePath = path.join(mediaDir, file);

    if (!fs.existsSync(filePath)) {
      console.log(`  ⚠️ Video file not found: ${file}`);
      videoHashes[actionName] = `QmPlaceholder${actionName}Hash`;
      continue;
    }

    try {
      console.log(`  📤 Uploading ${file}...`);

      // Upload as raw binary data, matching the webapp's upload method
      const fetch = (await import('node-fetch')).default;
      const fileBuffer = fs.readFileSync(filePath);

      const response = await fetch(`${publisher}/v1/blobs?epochs=5`, {
        method: 'PUT',
        body: fileBuffer,
        headers: {
          'Content-Type': 'application/octet-stream'
        }
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();

      if (result.newlyCreated) {
        videoHashes[actionName] = result.newlyCreated.blobObject.blobId;
        console.log(`  ✅ ${file} uploaded - Blob ID: ${videoHashes[actionName]}`);
      } else if (result.alreadyCertified) {
        videoHashes[actionName] = result.alreadyCertified.blobId;
        console.log(`  ♻️ ${file} already exists - Blob ID: ${videoHashes[actionName]}`);
      } else {
        throw new Error('Unexpected response format');
      }
    } catch (error) {
      console.log(`  ❌ Failed to upload ${file}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      videoHashes[actionName] = `QmPlaceholder${actionName}Hash`;
    }
  }

  return videoHashes;
}

async function main() {
  const networkName = network.name;
  console.log(`🚀 Deploying HumanOS to ${networkName}`);

  const [deployer] = await ethers.getSigners();
  console.log(`📝 Deployer: ${deployer.address}`);
  console.log(`💰 Balance: ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH`);

<<<<<<< Updated upstream
  // Define which action types will have video submissions (first 2)
  const actionTypesToSubmit = ["cap_bottle", "uncap_pen"];
  
  // Upload videos to Walrus first (only for submitted action types)
  const videoHashes = await uploadVideosToWalrus(deployer.address, actionTypesToSubmit);

  // Deploy all contracts (MockUSDC, WETH, UniswapV2Factory, UniswapV2Router02, HumanOS)
=======
  // Deploy all contracts (MockUSDC, UMA mocks, WETH, UniswapV2Factory, UniswapV2Router02, UMAVideoVerifier, HumanOS)
>>>>>>> Stashed changes
  console.log("\n📦 Deploying contracts...");

  const MockUSDC = await ethers.getContractFactory("MockUSDC");
  const mockUSDC = await MockUSDC.deploy();
  await mockUSDC.waitForDeployment();
  const mockUSDCAddress = await mockUSDC.getAddress();
  console.log(`✅ MockUSDC: ${mockUSDCAddress}`);

  // Deploy UMA Mock contracts
  const MockUMA = await ethers.getContractFactory("MockUMA");
  const mockUMA = await MockUMA.deploy();
  await mockUMA.waitForDeployment();
  const mockUMAAddress = await mockUMA.getAddress();
  console.log(`✅ MockUMA: ${mockUMAAddress}`);

  const MockOptimisticOracle = await ethers.getContractFactory("MockOptimisticOracle");
  const mockOptimisticOracle = await MockOptimisticOracle.deploy();
  await mockOptimisticOracle.waitForDeployment();
  const mockOptimisticOracleAddress = await mockOptimisticOracle.getAddress();
  console.log(`✅ MockOptimisticOracle: ${mockOptimisticOracleAddress}`);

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

  // Deploy UMAVideoVerifier
  const UMAVideoVerifier = await ethers.getContractFactory("UMAVideoVerifier");
  const umaVideoVerifier = await UMAVideoVerifier.deploy(
    mockOptimisticOracleAddress,
    mockUSDCAddress,
    ethers.ZeroAddress // Will be set after HumanOS deployment
  );
  await umaVideoVerifier.waitForDeployment();
  const umaVideoVerifierAddress = await umaVideoVerifier.getAddress();
  console.log(`✅ UMAVideoVerifier: ${umaVideoVerifierAddress}`);

  const HumanOS = await ethers.getContractFactory("HumanOS");
  const humanOS = await HumanOS.deploy(factoryAddress, routerAddress, mockUSDCAddress);
  await humanOS.waitForDeployment();
  const humanOSAddress = await humanOS.getAddress();
  console.log(`✅ HumanOS: ${humanOSAddress}`);

  // Connect UMAVideoVerifier to HumanOS
  await umaVideoVerifier.setHumanOS(humanOSAddress);
  await humanOS.setUMAVerifier(umaVideoVerifierAddress);
  console.log(`🔗 Connected UMA verifier to HumanOS`);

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
      MockUMA: mockUMAAddress,
      MockOptimisticOracle: mockOptimisticOracleAddress,
      UMAVideoVerifier: umaVideoVerifierAddress,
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
<<<<<<< Updated upstream
    const contractsToCopy = ['HumanOS', 'ActionToken', 'MockUSDC', 'WETH', 'UniswapV2Factory', 'UniswapV2Router02'];

=======
    const contractsToCopy = ['HumanOS', 'ActionToken', 'UMAVideoVerifier', 'MockUSDC', 'MockUMA', 'MockOptimisticOracle', 'WETH', 'UniswapV2Factory', 'UniswapV2Router02'];
    
>>>>>>> Stashed changes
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


  // Define action types using the real video hashes from Walrus (only for submitted types)
  const actionTypes = [
    {
      name: "cap_bottle",
      description: "Capping a bottle",
      fundingAmount: ethers.parseUnits("200", 18), // 200 USDC
      videoHash: videoHashes["cap_bottle"] || "QmPlaceholderCapBottleHash"
    },
    {
      name: "uncap_pen",
      description: "Uncapping a pen",
      fundingAmount: ethers.parseUnits("150", 18), // 150 USDC
      videoHash: videoHashes["uncap_pen"] || "QmPlaceholderUncapPenHash"
    },
    {
      name: "use_mouse",
      description: "Using a computer mouse",
      fundingAmount: ethers.parseUnits("100", 18), // 100 USDC
      videoHash: "QmPlaceholderUseMouseHash" // No video uploaded for this one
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

  // Submit videos for only the 2 action types that had videos uploaded to Walrus
  const actionTypesToSubmitData = actionTypes.filter(action => actionTypesToSubmit.includes(action.name));

  // Approve USDC for video submissions (10 USDC stake per submission)
  const stakePerSubmission = ethers.parseUnits("10", 18);
  const totalStakes = stakePerSubmission * BigInt(actionTypesToSubmitData.length);
  await mockUSDC.approve(humanOSAddress, totalStakes);

  for (const actionType of actionTypesToSubmitData) {
    try {
      console.log(`  📤 Submitting video for: ${actionType.name}`);
      const tx = await humanOS.submitVideo(actionType.name, actionType.videoHash);
      await tx.wait();
      console.log(`  ✅ Video submitted for ${actionType.name} (Hash: ${actionType.videoHash})`);
    } catch (error) {
      console.log(`  ❌ Failed to submit video for ${actionType.name}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

<<<<<<< Updated upstream
  // Approve one submission as admin (as requested)
  console.log("\n👨‍💼 Approving first submission as admin...");
  try {
    // Get the first submission (submissionId = 0)
    const submissionId = 0;
    const approveTx = await humanOS.approveSubmission(submissionId);
    await approveTx.wait();
    console.log(`✅ Approved submission ${submissionId} - ActionToken minted to submitter`);
  } catch (error) {
    console.log(`❌ Failed to approve submission: ${error instanceof Error ? error.message : 'Unknown error'}`);
=======
  // Give deployer some UMA tokens for UMA bond payments
  await mockUMA.mint(deployer.address, ethers.parseUnits("1000", 18)); // 1000 UMA tokens
  console.log(`✅ Minted UMA tokens for UMA oracle testing`);

  // Demonstrate UMA assertion for one submission
  console.log("\n🔮 Demonstrating UMA oracle integration...");
  
  // Approve UMA verifier to spend USDC for bonds (50 USDC per assertion)
  const umaBondAmount = ethers.parseUnits("50", 18); 
  await mockUSDC.approve(umaVideoVerifierAddress, umaBondAmount);
  
  // Assert validity of first video submission through UMA
  try {
    const firstSubmissionId = 0; // First submission ID
    const tx = await humanOS.assertVideoWithUMA(firstSubmissionId);
    await tx.wait();
    console.log(`  ✅ UMA assertion made for submission ${firstSubmissionId}`);
    console.log(`  🕒 Assertion will resolve automatically after 2 hours if not disputed`);
    console.log(`  ⚡ For testing: anyone can dispute within 30 minutes for quick resolution`);
  } catch (error) {
    console.log(`  ⚠️ UMA assertion demo skipped: ${error instanceof Error ? error.message : 'Unknown error'}`);
>>>>>>> Stashed changes
  }

  console.log("\n💾 System seeded successfully!");
  console.log("📋 Summary:");
  console.log(`  • Created ${actionTypes.length} action types`);
  console.log(`  • Submitted ${actionTypesToSubmitData.length} demo videos with Walrus blob IDs`);
  console.log(`  • Approved 1 submission as admin`);
  console.log(`  • Total funding: ${ethers.formatUnits(totalFunding, 18)} USDC`);
  console.log(`  • Videos will be claimable after 24-hour challenge period`);
  console.log(`  • Action type "${actionTypes[2].name}" has no submissions (available for creators)`);
  console.log(`  • 🔮 UMA oracle integration ready for decentralized dispute resolution`);

}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
