// Deploys MockUSDC + JokeVault to a local Hardhat node, mints test USDC and seeds the pool.
// Usage: npx hardhat node   (in another terminal)
//        npm run deploy:local
import { network } from "hardhat";

// Hardhat default account #1. Public, well-known test key: local use only.
export const LOCAL_SIGNER_KEY = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d";

const { ethers } = await network.getOrCreate();
const [deployer, ...others] = await ethers.getSigners();
const signerAddress = new ethers.Wallet(LOCAL_SIGNER_KEY).address;

const usdc = await ethers.deployContract("MockUSDC");
await usdc.waitForDeployment();
const vault = await ethers.deployContract("JokeVault", [await usdc.getAddress(), signerAddress, 1_000_000n, deployer.address]);
await vault.waitForDeployment();

for (const account of [deployer, ...others.slice(0, 4)]) {
  await (await usdc.mint(account.address, 1_000_000_000n)).wait(); // 1,000 USDC each
}
await (await usdc.approve(await vault.getAddress(), 100_000_000n)).wait();
await (await vault.fund(100_000_000n)).wait(); // seed pool with 100 USDC

const vaultAddr = await vault.getAddress();
const usdcAddr = await usdc.getAddress();
console.log(`MockUSDC:  ${usdcAddr}`);
console.log(`JokeVault: ${vaultAddr} (pool seeded with 100 USDC)`);
console.log(`\n# backend/.env\nSIGNER_PRIVATE_KEY=${LOCAL_SIGNER_KEY}\nCONTRACT_ADDRESS=${vaultAddr}\nCHAIN_ID=31337`);
console.log(`\n# frontend/.env.local\nNEXT_PUBLIC_CHAIN=localhost\nNEXT_PUBLIC_CONTRACT_ADDRESS=${vaultAddr}\nNEXT_PUBLIC_USDC_ADDRESS=${usdcAddr}\nNEXT_PUBLIC_BACKEND_URL=http://localhost:4000`);
