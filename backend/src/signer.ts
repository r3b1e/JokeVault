import { randomBytes } from "node:crypto";
import { Wallet, getAddress } from "ethers";

export const CLAIM_TYPES = {
  Claim: [
    { name: "user", type: "address" },
    { name: "score", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "expiry", type: "uint256" },
  ],
};

export type SignedClaim = {
  nonce: string; // decimal string (uint256)
  expiry: number; // unix seconds
  signature: string;
};

/** Tracks issued nonces until they expire so the backend never hands out a duplicate. */
export class NonceStore {
  private readonly issued = new Map<bigint, number>();

  next(expiry: number, now: number): bigint {
    this.prune(now);
    let nonce: bigint;
    do {
      nonce = BigInt(`0x${randomBytes(32).toString("hex")}`);
    } while (this.issued.has(nonce));
    this.issued.set(nonce, expiry);
    return nonce;
  }

  private prune(now: number) {
    for (const [nonce, expiry] of this.issued) if (expiry < now) this.issued.delete(nonce);
  }

  get size() {
    return this.issued.size;
  }
}

export class ClaimSigner {
  private readonly wallet: Wallet;
  private readonly domain;

  constructor(
    privateKey: string,
    chainId: number,
    contractAddress: string,
    private readonly ttlSeconds: number,
    private readonly nonces = new NonceStore(),
    private readonly now: () => number = () => Math.floor(Date.now() / 1000),
  ) {
    this.wallet = new Wallet(privateKey);
    this.domain = { name: "JokeVault", version: "1", chainId, verifyingContract: getAddress(contractAddress) };
  }

  get address() {
    return this.wallet.address;
  }

  get typedDataDomain() {
    return this.domain;
  }

  async sign(user: string, score: number): Promise<SignedClaim> {
    const now = this.now();
    const expiry = now + this.ttlSeconds;
    const nonce = this.nonces.next(expiry, now);
    const signature = await this.wallet.signTypedData(this.domain, CLAIM_TYPES, {
      user: getAddress(user),
      score,
      nonce,
      expiry,
    });
    return { nonce: nonce.toString(), expiry, signature };
  }
}
