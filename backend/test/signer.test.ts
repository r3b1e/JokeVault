import { Wallet, verifyTypedData } from "ethers";
import { describe, expect, it } from "vitest";
import { CLAIM_TYPES, ClaimSigner, NonceStore } from "../src/signer.js";

const KEY = Wallet.createRandom().privateKey;
const CONTRACT = "0x1111111111111111111111111111111111111111";
const USER = "0x2222222222222222222222222222222222222222";

describe("ClaimSigner", () => {
  it("produces an EIP-712 signature the contract's signer recovers", async () => {
    const signer = new ClaimSigner(KEY, 84532, CONTRACT, 600, new NonceStore(), () => 1_000);
    const claim = await signer.sign(USER, 4);
    expect(claim.expiry).toBe(1_600);
    const recovered = verifyTypedData(
      { name: "JokeVault", version: "1", chainId: 84532, verifyingContract: CONTRACT },
      CLAIM_TYPES,
      { user: USER, score: 4, nonce: BigInt(claim.nonce), expiry: claim.expiry },
      claim.signature,
    );
    expect(recovered).toBe(signer.address);
  });

  it("signature does not verify for a different score or chain", async () => {
    const signer = new ClaimSigner(KEY, 84532, CONTRACT, 600);
    const claim = await signer.sign(USER, 4);
    const value = { user: USER, score: 5, nonce: BigInt(claim.nonce), expiry: claim.expiry };
    const domain = { name: "JokeVault", version: "1", chainId: 84532, verifyingContract: CONTRACT };
    expect(verifyTypedData(domain, CLAIM_TYPES, value, claim.signature)).not.toBe(signer.address);
    expect(verifyTypedData({ ...domain, chainId: 1 }, CLAIM_TYPES, { ...value, score: 4 }, claim.signature)).not.toBe(signer.address);
  });

  it("issues unique nonces", async () => {
    const signer = new ClaimSigner(KEY, 84532, CONTRACT, 600);
    const nonces = new Set<string>();
    for (let i = 0; i < 50; i++) nonces.add((await signer.sign(USER, 4)).nonce);
    expect(nonces.size).toBe(50);
  });
});

describe("NonceStore", () => {
  it("prunes expired nonces", () => {
    const store = new NonceStore();
    store.next(100, 0);
    store.next(200, 0);
    expect(store.size).toBe(2);
    store.next(300, 150);
    expect(store.size).toBe(2); // first pruned, third added
  });
});
