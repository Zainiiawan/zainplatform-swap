const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with account:", deployer.address);
  
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", hre.ethers.formatEther(balance), "ETH");

  const ZainPlatformRouter = await hre.ethers.getContractFactory("ZainPlatformRouter");
  const router = await ZainPlatformRouter.deploy();

  await router.waitForDeployment();
  const address = await router.getAddress();

  console.log("ZainPlatformRouter deployed to:", address);

  const deploymentInfo = {
    network: hre.network.name,
    contractAddress: address,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    transactionHash: router.deploymentTransaction()?.hash
  };

  console.log("Deployment Info:", JSON.stringify(deploymentInfo, null, 2));

  return address;
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Deployment failed:", error);
    process.exit(1);
  });
