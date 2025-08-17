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
  console.log(`🌱 Seeding HumanOS system on ${networkName}`);

  const [deployer] = await ethers.getSigners();
  console.log(`📝 Deployer: ${deployer.address}`);
  console.log(`💰 Balance: ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH`);

  // Load deployment addresses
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

  const { MockUSDC: mockUSDCAddress, HumanOS: humanOSAddress } = networkDeployment.contracts;

  if (!mockUSDCAddress || !humanOSAddress) {
    console.log(`❌ Required contract addresses not found for ${networkName}`);
    return;
  }

  console.log(`📋 Using contracts:`);
  console.log(`  MockUSDC: ${mockUSDCAddress}`);
  console.log(`  HumanOS: ${humanOSAddress}`);

  // Get contract instances
  const mockUSDC = await ethers.getContractAt("MockUSDC", mockUSDCAddress);
  const humanOS = await ethers.getContractAt("HumanOS", humanOSAddress);

  // Define which action types will have video submissions (first 2)
  const actionTypesToSubmit = ["cap_bottle", "uncap_pen"];
  
  // Upload videos to Walrus first (only for submitted action types)
  const videoHashes = await uploadVideosToWalrus(deployer.address, actionTypesToSubmit);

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

  // Check if action types already exist
  console.log("\n🔍 Checking existing action types...");
  let existingActionTypes = 0;
  for (const actionType of actionTypes) {
    try {
      const actionTypeData = await humanOS.actionTypes(actionType.name);
      if (actionTypeData.isActive) {
        console.log(`  ✅ ${actionType.name} already exists`);
        existingActionTypes++;
      }
    } catch (error) {
      console.log(`  ❌ ${actionType.name} does not exist`);
    }
  }

  if (existingActionTypes === actionTypes.length) {
    console.log(`⏭️  All action types already exist, checking submissions...`);
  } else {
    // Approve HumanOS to spend USDC for action type creation
    const totalFunding = actionTypes.reduce((sum, action) => sum + action.fundingAmount, 0n);
    await mockUSDC.approve(humanOSAddress, totalFunding);
    console.log(`✅ Approved ${ethers.formatUnits(totalFunding, 18)} USDC for HumanOS`);

    // Create action types
    for (const actionType of actionTypes) {
      try {
        // Check if it already exists first
        try {
          const actionTypeData = await humanOS.actionTypes(actionType.name);
          if (actionTypeData.isActive) {
            console.log(`  ⏭️  ${actionType.name} already exists, skipping`);
            continue;
          }
        } catch (error) {
          // Action type doesn't exist, proceed to create
        }

        console.log(`  📝 Creating action type: ${actionType.name}`);
        const tx = await humanOS.requestNewActionType(actionType.name, actionType.fundingAmount);
        await tx.wait();
        console.log(`  ✅ ${actionType.name} - funded with ${ethers.formatUnits(actionType.fundingAmount, 18)} USDC`);
      } catch (error) {
        console.log(`  ❌ Failed to create ${actionType.name}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
  }

  // Submit some initial videos to demonstrate the system
  console.log("\n📹 Submitting initial video demonstrations...");

  // Submit videos for only the 2 action types that had videos uploaded to Walrus
  const actionTypesToSubmitData = actionTypes.filter(action => actionTypesToSubmit.includes(action.name));

  // Check existing submissions first
  try {
    // Try to get submission count using different method names
    let submissionCount;
    try {
      submissionCount = await humanOS.submissionCounter();
    } catch (e) {
      try {
        submissionCount = await humanOS.nextSubmissionId();
      } catch (e2) {
        // If neither works, assume 0
        submissionCount = 0;
      }
    }
    console.log(`  📊 Current submission count: ${submissionCount}`);
    
    if (submissionCount > 0) {
      console.log(`  ⏭️  Submissions already exist, checking if we need more...`);
    }
  } catch (error) {
    console.log(`  ⚠️ Could not check submission count: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  // Approve USDC for video submissions (10 USDC stake per submission)
  const stakePerSubmission = ethers.parseUnits("10", 18);
  const totalStakes = stakePerSubmission * BigInt(actionTypesToSubmitData.length);
  await mockUSDC.approve(humanOSAddress, totalStakes);
  console.log(`✅ Approved ${ethers.formatUnits(totalStakes, 18)} USDC for video submissions`);

  for (const actionType of actionTypesToSubmitData) {
    try {
      console.log(`  📤 Submitting video for: ${actionType.name}`);
      const tx = await humanOS.submitVideo(actionType.name, actionType.videoHash);
      await tx.wait();
      console.log(`  ✅ Video submitted for ${actionType.name} (Hash: ${actionType.videoHash})`);
    } catch (error) {
      if (error instanceof Error && error.message.includes("revert")) {
        console.log(`  ⏭️  Video for ${actionType.name} may already be submitted`);
      } else {
        console.log(`  ❌ Failed to submit video for ${actionType.name}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
  }

  // Approve one submission as admin (as requested)
  console.log("\n👨‍💼 Checking admin approval status...");
  try {
    // Check if we have submissions to approve
    let submissionCount;
    try {
      submissionCount = await humanOS.submissionCounter();
    } catch (e) {
      try {
        submissionCount = await humanOS.nextSubmissionId();
      } catch (e2) {
        submissionCount = 0;
      }
    }
    
    if (submissionCount > 0) {
      // Check if the first submission is already approved
      try {
        const submission = await humanOS.submissions(0);
        if (submission.isApproved) {
          console.log(`⏭️  Submission 0 already approved`);
        } else {
          console.log(`📝 Approving first submission as admin...`);
          const approveTx = await humanOS.approveSubmission(0);
          await approveTx.wait();
          console.log(`✅ Approved submission 0 - ActionToken minted to submitter`);
        }
      } catch (submissionError) {
        console.log(`❌ Could not check/approve submission 0: ${submissionError instanceof Error ? submissionError.message : 'Unknown error'}`);
      }
    } else {
      console.log(`⚠️ No submissions found to approve`);
    }
  } catch (error) {
    console.log(`❌ Failed to check submission count: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  console.log("\n🎉 Seeding completed!");
  console.log("📋 Summary:");
  console.log(`  • Processed ${actionTypes.length} action types`);
  console.log(`  • Processed ${actionTypesToSubmitData.length} demo videos with Walrus blob IDs`);
  console.log(`  • System is ready for use on ${networkName}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Seeding failed:", error);
    process.exit(1);
  });