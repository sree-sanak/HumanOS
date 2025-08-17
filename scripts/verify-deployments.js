const { ethers, network } = require("hardhat");

async function verifyContract(networkName, contractAddress) {
  console.log(`\n🔍 Verifying ${networkName} deployment at ${contractAddress}`);
  
  try {
    // Get the HumanOS contract
    const HumanOS = await ethers.getContractFactory("HumanOS");
    const humanOS = HumanOS.attach(contractAddress);
    
    // Call a simple view function to verify it's working
    try {
      const tokenPrice = await humanOS.getTokenPrice("cap_bottle");
      console.log(`✅ Token price for cap_bottle: ${ethers.formatUnits(tokenPrice, 18)} USDC`);
    } catch (error) {
      console.log(`ℹ️ No token price available (expected for action types without liquidity)`);
    }
    
    // Check basic contract info
    const usdc = await humanOS.USDC();
    console.log(`✅ USDC address: ${usdc}`);
    
    const nextSubmissionId = await humanOS.nextSubmissionId();
    console.log(`✅ Next submission ID: ${nextSubmissionId.toString()}`);
    
    // Check if contract is paused
    const paused = await humanOS.paused();
    console.log(`✅ Contract paused: ${paused}`);
    
    return true;
  } catch (error) {
    console.log(`❌ Failed to verify: ${error.message}`);
    return false;
  }
}

async function main() {
  console.log(`🚀 Verifying deployments on ${network.name}`);
  
  const deployments = {
    hederaTestnet: "0x6Df5129261F090365D4F63Eead63eF4cc60222A6",
    zircuitTestnet: "0x6Df5129261F090365D4F63Eead63eF4cc60222A6"
  };
  
  const address = deployments[network.name];
  if (!address) {
    console.log(`❌ No deployment found for ${network.name}`);
    return;
  }
  
  await verifyContract(network.name, address);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });