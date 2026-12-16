import { network } from "hardhat";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var ${name}`);
  return value;
}

const { ethers } = await network.getOrCreate();
const [deployer] = await ethers.getSigners();

const usdc = requireEnv("USDC_ADDRESS");
const signer = requireEnv("SIGNER_ADDRESS");
const reward = BigInt(process.env.REWARD_AMOUNT ?? "1000000");

console.log(`Deploying JokeVault from ${deployer.address}`);
const vault = await ethers.deployContract("JokeVault", [usdc, signer, reward, deployer.address]);
await vault.waitForDeployment();
console.log(`JokeVault deployed at ${await vault.getAddress()}`);
