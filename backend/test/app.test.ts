import { Wallet } from "ethers";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { ScoringError, type HumorScore, type Scorer } from "../src/scoring.js";
import { ClaimSigner } from "../src/signer.js";

const USER = "0x2222222222222222222222222222222222222222";
const CONTRACT = "0x1111111111111111111111111111111111111111";

function fixedScorer(score: HumorScore): Scorer {
  return { name: "fixed", score: async () => score };
}

function makeApp(scorer: Scorer, rateLimitPerMinute = 100) {
  const signer = new ClaimSigner(Wallet.createRandom().privateKey, 31337, CONTRACT, 600);
  return createApp({ scorer, signer, corsOrigins: ["http://localhost:3000"], rateLimitPerMinute });
}

describe("POST /score", () => {
  it("returns a signed claim when the score beats the threshold", async () => {
    const res = await request(makeApp(fixedScorer(4))).post("/score").send({ joke: "A funny joke!", address: USER });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ score: 4, threshold: 3, eligible: true });
    expect(res.body.claim.signature).toMatch(/^0x[0-9a-f]{130}$/);
    expect(res.body.claim.nonce).toMatch(/^\d+$/);
    expect(typeof res.body.claim.expiry).toBe("number");
  });

  it("returns no signature at or below the threshold", async () => {
    const res = await request(makeApp(fixedScorer(3))).post("/score").send({ joke: "An ok joke", address: USER });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ score: 3, eligible: false, claim: null });
  });

  it.each([
    [{ joke: "hey", address: USER }, /at least 5/],
    [{ joke: "x".repeat(501), address: USER }, /at most 500/],
    [{ joke: "A funny joke", address: "0xnope" }, /Invalid wallet address/],
    [{ address: USER }, /.+/],
  ])("rejects invalid body %#", async (body, msg) => {
    const res = await request(makeApp(fixedScorer(5))).post("/score").send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(msg);
  });

  it("returns 400 for malformed JSON", async () => {
    const res = await request(makeApp(fixedScorer(5))).post("/score").set("Content-Type", "application/json").send("{bad");
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Malformed JSON body");
  });

  it("returns 502 when the AI scorer fails", async () => {
    const failing: Scorer = { name: "down", score: async () => { throw new ScoringError("down"); } };
    const res = await request(makeApp(failing)).post("/score").send({ joke: "A funny joke", address: USER });
    expect(res.status).toBe(502);
  });

  it("rate limits per client", async () => {
    const app = makeApp(fixedScorer(2), 2);
    const body = { joke: "A funny joke", address: USER };
    expect((await request(app).post("/score").send(body)).status).toBe(200);
    expect((await request(app).post("/score").send(body)).status).toBe(200);
    const limited = await request(app).post("/score").send(body);
    expect(limited.status).toBe(429);
    expect(limited.body.error).toMatch(/Too many/);
  });
});

describe("misc routes", () => {
  it("GET /health reports scorer and signer", async () => {
    const res = await request(makeApp(fixedScorer(4))).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, scorer: "fixed", domain: { name: "JokeVault", chainId: 31337 } });
  });

  it("unknown routes 404 as JSON", async () => {
    const res = await request(makeApp(fixedScorer(4))).get("/nope");
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("Not found");
  });
});

describe("loadConfig", () => {
  const valid = { SIGNER_PRIVATE_KEY: Wallet.createRandom().privateKey, CONTRACT_ADDRESS: CONTRACT };

  it("applies defaults", () => {
    const c = loadConfig(valid);
    expect(c).toMatchObject({ port: 4000, chainId: 84532, signatureTtlSeconds: 600, hfApiToken: undefined });
    expect(c.corsOrigins).toEqual(["http://localhost:3000"]);
  });

  it("reports invalid values", () => {
    expect(() => loadConfig({ ...valid, SIGNER_PRIVATE_KEY: "abc" })).toThrow(/SIGNER_PRIVATE_KEY/);
    expect(() => loadConfig({ ...valid, CONTRACT_ADDRESS: "0x123" })).toThrow(/CONTRACT_ADDRESS/);
  });
});
