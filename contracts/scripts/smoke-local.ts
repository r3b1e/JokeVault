// End-to-end smoke test: asks a running backend for a signed claim and redeems it on a local node.
// Requires: hardhat node, `npm run deploy:local`, and the backend running with that output.
// Usage: VAULT=0x... BACKEND_URL=http://localhost:4000 npm run smoke:local
import { network } from "hardhat";

const vaultAddress = process.env.VAULT;
const backendUrl = process.env.BACKEND_URL ?? "http://localhost:4000";
if (!vaultAddress) throw new Error("Set VAULT to the JokeVault address");

const { ethers } = await network.getOrCreate();
const signers = await ethers.getSigners();
const vault = await ethers.getContractAt("JokeVault", vaultAddress);
const usdc = await ethers.getContractAt("MockUSDC", await vault.usdc());

// Pick the first account that hasn't claimed yet.
let user;
for (const s of signers.slice(2)) if (!(await vault.hasClaimed(s.address))) { user = s; break; }
if (!user) throw new Error("All test accounts already claimed; restart the node");

const joke = "Why do programmers prefer dark mode? Because light attracts bugs! lol";
const res = await fetch(`${backendUrl}/score`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ joke, address: user.address }),
});
const body = await res.json();
console.log("backend:", res.status, JSON.stringify({ score: body.score, eligible: body.eligible, scorer: body.scorer }));
if (!body.claim) throw new Error("Backend did not return a claim; joke not eligible?");

const before = await usdc.balanceOf(user.address);
const tx = await vault.connect(user).claim(body.score, body.claim.nonce, body.claim.expiry, body.claim.signature);
await tx.wait();
const after = await usdc.balanceOf(user.address);
console.log(`claimed: ${user.address} received ${after - before} base units; pool now ${await vault.poolBalance()}`);

try {
  await vault.connect(user).claim(body.score, body.claim.nonce, body.claim.expiry, body.claim.signature);
  throw new Error("second claim unexpectedly succeeded");
} catch (err) {
  const msg = (err as Error).message;
  if (!/AlreadyClaimed/.test(msg)) throw err;
  console.log("double claim correctly rejected: AlreadyClaimed");
}
console.log("SMOKE TEST PASSED");
