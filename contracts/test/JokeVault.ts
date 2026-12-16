import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.getOrCreate();

const REWARD = 1_000_000n; // 1 USDC
const CLAIM_TYPES = {
  Claim: [
    { name: "user", type: "address" },
    { name: "score", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "expiry", type: "uint256" },
  ],
};

async function deployFixture() {
  const [owner, backend, donor, alice, bob, attacker] = await ethers.getSigners();
  const usdc = await ethers.deployContract("MockUSDC");
  const vault = await ethers.deployContract("JokeVault", [
    await usdc.getAddress(),
    backend.address,
    REWARD,
    owner.address,
  ]);
  await usdc.mint(donor.address, 10_000_000n);
  return { owner, backend, donor, alice, bob, attacker, usdc, vault };
}

async function sign(
  signer: Awaited<ReturnType<typeof ethers.getSigners>>[number],
  vault: Awaited<ReturnType<typeof deployFixture>>["vault"],
  value: { user: string; score: bigint; nonce: bigint; expiry: bigint },
) {
  const { chainId } = await ethers.provider.getNetwork();
  const domain = { name: "JokeVault", version: "1", chainId, verifyingContract: await vault.getAddress() };
  return signer.signTypedData(domain, CLAIM_TYPES, value);
}

async function futureExpiry(seconds = 600) {
  return BigInt((await networkHelpers.time.latest()) + seconds);
}

async function fundedFixture() {
  const f = await deployFixture();
  await f.usdc.connect(f.donor).approve(await f.vault.getAddress(), 5_000_000n);
  await f.vault.connect(f.donor).fund(5_000_000n);
  return f;
}

describe("JokeVault", () => {
  describe("deployment", () => {
    it("stores config", async () => {
      const { vault, usdc, backend, owner } = await networkHelpers.loadFixture(deployFixture);
      expect(await vault.usdc()).to.equal(await usdc.getAddress());
      expect(await vault.signer()).to.equal(backend.address);
      expect(await vault.rewardAmount()).to.equal(REWARD);
      expect(await vault.owner()).to.equal(owner.address);
      expect(await vault.poolBalance()).to.equal(0n);
    });

    it("rejects zero addresses and zero reward", async () => {
      const { usdc, backend, owner } = await networkHelpers.loadFixture(deployFixture);
      const Vault = await ethers.getContractFactory("JokeVault");
      const usdcAddr = await usdc.getAddress();
      await expect(ethers.deployContract("JokeVault", [ethers.ZeroAddress, backend.address, REWARD, owner.address]))
        .to.be.revertedWithCustomError(Vault, "ZeroAddress");
      await expect(ethers.deployContract("JokeVault", [usdcAddr, ethers.ZeroAddress, REWARD, owner.address]))
        .to.be.revertedWithCustomError(Vault, "ZeroAddress");
      await expect(ethers.deployContract("JokeVault", [usdcAddr, backend.address, 0n, owner.address]))
        .to.be.revertedWithCustomError(Vault, "ZeroAmount");
    });
  });

  describe("fund", () => {
    it("transfers USDC in and emits Funded", async () => {
      const { vault, usdc, donor } = await networkHelpers.loadFixture(deployFixture);
      await usdc.connect(donor).approve(await vault.getAddress(), 2_000_000n);
      await expect(vault.connect(donor).fund(2_000_000n))
        .to.emit(vault, "Funded")
        .withArgs(donor.address, 2_000_000n);
      expect(await vault.poolBalance()).to.equal(2_000_000n);
      expect(await usdc.balanceOf(donor.address)).to.equal(8_000_000n);
    });

    it("rejects zero amount", async () => {
      const { vault, donor } = await networkHelpers.loadFixture(deployFixture);
      await expect(vault.connect(donor).fund(0n)).to.be.revertedWithCustomError(vault, "ZeroAmount");
    });

    it("reverts without approval", async () => {
      const { vault, usdc, donor } = await networkHelpers.loadFixture(deployFixture);
      await expect(vault.connect(donor).fund(1n)).to.be.revertedWithCustomError(usdc, "ERC20InsufficientAllowance");
    });
  });

  describe("claim", () => {
    it("pays the reward for a valid signature and emits Claimed", async () => {
      const { vault, usdc, backend, alice } = await networkHelpers.loadFixture(fundedFixture);
      const value = { user: alice.address, score: 4n, nonce: 1n, expiry: await futureExpiry() };
      const sig = await sign(backend, vault, value);
      await expect(vault.connect(alice).claim(value.score, value.nonce, value.expiry, sig))
        .to.emit(vault, "Claimed")
        .withArgs(alice.address, 4n, 1n, REWARD);
      expect(await usdc.balanceOf(alice.address)).to.equal(REWARD);
      expect(await vault.poolBalance()).to.equal(4_000_000n);
      expect(await vault.hasClaimed(alice.address)).to.equal(true);
      expect(await vault.usedNonces(1n)).to.equal(true);
    });

    it("accepts the max score of 5", async () => {
      const { vault, backend, alice } = await networkHelpers.loadFixture(fundedFixture);
      const value = { user: alice.address, score: 5n, nonce: 2n, expiry: await futureExpiry() };
      await expect(vault.connect(alice).claim(5n, 2n, value.expiry, await sign(backend, vault, value))).to.emit(vault, "Claimed");
    });

    it("rejects score at or below the threshold", async () => {
      const { vault, backend, alice } = await networkHelpers.loadFixture(fundedFixture);
      const value = { user: alice.address, score: 3n, nonce: 1n, expiry: await futureExpiry() };
      await expect(vault.connect(alice).claim(3n, 1n, value.expiry, await sign(backend, vault, value)))
        .to.be.revertedWithCustomError(vault, "ScoreTooLow");
    });

    it("rejects out-of-range scores", async () => {
      const { vault, backend, alice } = await networkHelpers.loadFixture(fundedFixture);
      for (const score of [0n, 6n]) {
        const value = { user: alice.address, score, nonce: 1n, expiry: await futureExpiry() };
        await expect(vault.connect(alice).claim(score, 1n, value.expiry, await sign(backend, vault, value)))
          .to.be.revertedWithCustomError(vault, "InvalidScore");
      }
    });

    it("rejects an expired signature", async () => {
      const { vault, backend, alice } = await networkHelpers.loadFixture(fundedFixture);
      const value = { user: alice.address, score: 4n, nonce: 1n, expiry: await futureExpiry(60) };
      const sig = await sign(backend, vault, value);
      await networkHelpers.time.increase(61);
      await expect(vault.connect(alice).claim(4n, 1n, value.expiry, sig)).to.be.revertedWithCustomError(vault, "SignatureExpired");
    });

    it("rejects a signature from a non-backend key", async () => {
      const { vault, attacker, alice } = await networkHelpers.loadFixture(fundedFixture);
      const value = { user: alice.address, score: 5n, nonce: 1n, expiry: await futureExpiry() };
      await expect(vault.connect(alice).claim(5n, 1n, value.expiry, await sign(attacker, vault, value)))
        .to.be.revertedWithCustomError(vault, "InvalidSignature");
    });

    it("rejects a tampered score", async () => {
      const { vault, backend, alice } = await networkHelpers.loadFixture(fundedFixture);
      const value = { user: alice.address, score: 4n, nonce: 1n, expiry: await futureExpiry() };
      const sig = await sign(backend, vault, value);
      await expect(vault.connect(alice).claim(5n, 1n, value.expiry, sig)).to.be.revertedWithCustomError(vault, "InvalidSignature");
    });

    it("rejects a signature used by a different wallet", async () => {
      const { vault, backend, alice, bob } = await networkHelpers.loadFixture(fundedFixture);
      const value = { user: alice.address, score: 4n, nonce: 1n, expiry: await futureExpiry() };
      const sig = await sign(backend, vault, value);
      await expect(vault.connect(bob).claim(4n, 1n, value.expiry, sig)).to.be.revertedWithCustomError(vault, "InvalidSignature");
    });

    it("rejects a malformed signature", async () => {
      const { vault, alice } = await networkHelpers.loadFixture(fundedFixture);
      await expect(vault.connect(alice).claim(4n, 1n, await futureExpiry(), "0x1234"))
        .to.be.revertedWithCustomError(vault, "InvalidSignature");
    });

    it("allows only one claim per wallet", async () => {
      const { vault, backend, alice } = await networkHelpers.loadFixture(fundedFixture);
      const expiry = await futureExpiry();
      const first = { user: alice.address, score: 4n, nonce: 1n, expiry };
      await vault.connect(alice).claim(4n, 1n, expiry, await sign(backend, vault, first));
      const second = { user: alice.address, score: 4n, nonce: 2n, expiry };
      await expect(vault.connect(alice).claim(4n, 2n, expiry, await sign(backend, vault, second)))
        .to.be.revertedWithCustomError(vault, "AlreadyClaimed");
    });

    it("rejects a reused nonce", async () => {
      const { vault, backend, alice, bob } = await networkHelpers.loadFixture(fundedFixture);
      const expiry = await futureExpiry();
      await vault.connect(alice).claim(4n, 7n, expiry, await sign(backend, vault, { user: alice.address, score: 4n, nonce: 7n, expiry }));
      await expect(vault.connect(bob).claim(4n, 7n, expiry, await sign(backend, vault, { user: bob.address, score: 4n, nonce: 7n, expiry })))
        .to.be.revertedWithCustomError(vault, "NonceUsed");
    });

    it("reverts with PoolEmpty when balance is below the reward", async () => {
      const { vault, backend, alice } = await networkHelpers.loadFixture(deployFixture);
      const value = { user: alice.address, score: 4n, nonce: 1n, expiry: await futureExpiry() };
      await expect(vault.connect(alice).claim(4n, 1n, value.expiry, await sign(backend, vault, value)))
        .to.be.revertedWithCustomError(vault, "PoolEmpty");
    });
  });

  describe("admin", () => {
    it("owner can rotate signer; old signer stops working", async () => {
      const { vault, owner, backend, attacker, alice } = await networkHelpers.loadFixture(fundedFixture);
      await expect(vault.connect(owner).setSigner(attacker.address))
        .to.emit(vault, "SignerUpdated")
        .withArgs(backend.address, attacker.address);
      const value = { user: alice.address, score: 4n, nonce: 1n, expiry: await futureExpiry() };
      await expect(vault.connect(alice).claim(4n, 1n, value.expiry, await sign(backend, vault, value)))
        .to.be.revertedWithCustomError(vault, "InvalidSignature");
    });

    it("owner can change reward amount", async () => {
      const { vault, owner } = await networkHelpers.loadFixture(deployFixture);
      await expect(vault.connect(owner).setRewardAmount(2_000_000n))
        .to.emit(vault, "RewardAmountUpdated")
        .withArgs(REWARD, 2_000_000n);
      expect(await vault.rewardAmount()).to.equal(2_000_000n);
    });

    it("non-owners cannot call admin functions", async () => {
      const { vault, attacker } = await networkHelpers.loadFixture(deployFixture);
      await expect(vault.connect(attacker).setSigner(attacker.address)).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
      await expect(vault.connect(attacker).setRewardAmount(1n)).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
    });

    it("admin setters reject zero values", async () => {
      const { vault, owner } = await networkHelpers.loadFixture(deployFixture);
      await expect(vault.connect(owner).setSigner(ethers.ZeroAddress)).to.be.revertedWithCustomError(vault, "ZeroAddress");
      await expect(vault.connect(owner).setRewardAmount(0n)).to.be.revertedWithCustomError(vault, "ZeroAmount");
    });
  });
});
