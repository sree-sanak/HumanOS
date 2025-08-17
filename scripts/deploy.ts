import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface DeploymentState {
  chainId: number;
  timestamp: string;
  deployer: string;
  contracts: { [key: string]: string };
}

interface DeploymentConfig {
  [networkName: string]: DeploymentState;
}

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

async function loadDeploymentState(): Promise<DeploymentConfig> {
  const filename = './frontend/src/contracts/deployments.json';
  try {
    if (fs.existsSync(filename)) {
      return JSON.parse(fs.readFileSync(filename, 'utf8'));
    }
  } catch (error) {
    console.log('📄 No existing deployments found, starting fresh');
  }
  return {};
}

async function saveDeploymentState(deployments: DeploymentConfig): Promise<void> {
  const frontendDir = './frontend/src/contracts';
  if (!fs.existsSync(frontendDir)) {
    fs.mkdirSync(frontendDir, { recursive: true });
  }
  const filename = `${frontendDir}/deployments.json`;
  fs.writeFileSync(filename, JSON.stringify(deployments, null, 2));
  console.log(`💾 Updated ${filename}`);
}

async function isContractDeployed(address: string): Promise<boolean> {
  try {
    const code = await ethers.provider.getCode(address);
    return code !== '0x';
  } catch (error) {
    return false;
  }
}

async function getDeployedContracts(networkName: string, deployments: DeploymentConfig): Promise<{ [key: string]: string }> {
  const networkDeployment = deployments[networkName];
  if (!networkDeployment) {
    console.log(`📍 No previous deployments found for ${networkName}`);
    return {};
  }

  const deployedContracts: { [key: string]: string } = {};
  
  console.log(`🔍 Checking existing deployments on ${networkName}...`);
  for (const [contractName, address] of Object.entries(networkDeployment.contracts)) {
    const isDeployed = await isContractDeployed(address);
    if (isDeployed) {
      deployedContracts[contractName] = address;
      console.log(`  ✅ ${contractName}: ${address} (already deployed)`);
    } else {
      console.log(`  ❌ ${contractName}: ${address} (contract not found, will redeploy)`);
    }
  }

  return deployedContracts;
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

async function deployContract(contractName: string, deployArgs: any[] = [], deployedContracts: { [key: string]: string } = {}): Promise<string> {
  if (deployedContracts[contractName]) {
    console.log(`⏭️  ${contractName}: ${deployedContracts[contractName]} (skipping, already deployed)`);
    return deployedContracts[contractName];
  }

  console.log(`🔨 Deploying ${contractName}...`);
  const ContractFactory = await ethers.getContractFactory(contractName);
  const contract = await ContractFactory.deploy(...deployArgs);
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  console.log(`✅ ${contractName}: ${address} (newly deployed)`);
  return address;
}

async function main() {
  const networkName = network.name;
  console.log(`🚀 Deploying HumanOS to ${networkName}`);

  const [deployer] = await ethers.getSigners();
  console.log(`📝 Deployer: ${deployer.address}`);
  console.log(`💰 Balance: ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH`);

  // Load existing deployment state
  const deployments = await loadDeploymentState();
  const deployedContracts = await getDeployedContracts(networkName, deployments);

  // Define which action types will have video submissions (first 2)
  const actionTypesToSubmit = ["cap_bottle", "uncap_pen"];
  
  // Upload videos to Walrus first (only for submitted action types)
  const videoHashes = await uploadVideosToWalrus(deployer.address, actionTypesToSubmit);

  // Deploy contracts incrementally
  console.log("\n📦 Deploying contracts...");

  // Deploy contracts in dependency order
  const mockUSDCAddress = await deployContract("MockUSDC", [], deployedContracts);
  const wethAddress = await deployContract("WETH", [], deployedContracts);
  
  // Factory depends on deployer address
  const factoryAddress = await deployContract("UniswapV2Factory", [deployer.address], deployedContracts);
  
  // Router depends on factory and WETH
  const routerAddress = await deployContract("UniswapV2Router02", [factoryAddress, wethAddress], deployedContracts);
  
  // HumanOS depends on factory, router, and USDC
  const humanOSAddress = await deployContract("HumanOS", [factoryAddress, routerAddress, mockUSDCAddress], deployedContracts);

  // Update deployment state
  const chainId = network.config.chainId || Number((await ethers.provider.getNetwork()).chainId);
  deployments[networkName] = {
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

  await saveDeploymentState(deployments);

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

  // Check if we need to seed the system (only for newly deployed HumanOS)
  const isNewDeployment = !deployedContracts['HumanOS'];
  
  if (isNewDeployment) {
    console.log("\n🌱 Seeding system with initial data...");

    // Get contract instances
    const mockUSDC = await ethers.getContractAt("MockUSDC", mockUSDCAddress);
    const humanOS = await ethers.getContractAt("HumanOS", humanOSAddress);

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
    }

    console.log("\n💾 System seeded successfully!");
    console.log("📋 Summary:");
    console.log(`  • Created ${actionTypes.length} action types`);
    console.log(`  • Submitted ${actionTypes.filter(action => actionTypesToSubmit.includes(action.name)).length} demo videos with Walrus blob IDs`);
    console.log(`  • Approved 1 submission as admin`);
    console.log(`  • Total funding: ${ethers.formatUnits(actionTypes.reduce((sum, action) => sum + action.fundingAmount, 0n), 18)} USDC`);
    console.log(`  • Videos will be claimable after 24-hour challenge period`);
    console.log(`  • Action type "${actionTypes[2].name}" has no submissions (available for creators)`);
  } else {
    console.log("\n⏭️  Skipping system seeding (HumanOS contract already deployed and seeded)");
  }

}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
