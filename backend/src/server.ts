import { existsSync } from "node:fs";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { HeuristicScorer, HuggingFaceScorer } from "./scoring.js";
import { ClaimSigner } from "./signer.js";

if (existsSync(".env")) process.loadEnvFile(".env");

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error((err as Error).message);
  process.exit(1);
}

const scorer = config.hfApiToken
  ? new HuggingFaceScorer(config.hfApiToken, config.hfModel)
  : new HeuristicScorer();
if (!config.hfApiToken) console.warn("HF_API_TOKEN not set: using the dev-only heuristic scorer.");

const signer = new ClaimSigner(config.signerPrivateKey, config.chainId, config.contractAddress, config.signatureTtlSeconds);

const app = createApp({
  scorer,
  signer,
  corsOrigins: config.corsOrigins,
  rateLimitPerMinute: config.rateLimitPerMinute,
});

app.listen(config.port, () => {
  console.log(`JokeVault backend on http://localhost:${config.port}`);
  console.log(`  scorer=${scorer.name} signer=${signer.address} chainId=${config.chainId} contract=${config.contractAddress}`);
});
