import { isAddress } from "ethers";
import { z } from "zod";

const hexKey = /^0x[0-9a-fA-F]{64}$/;

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  SIGNER_PRIVATE_KEY: z.string().regex(hexKey, "must be a 0x-prefixed 32-byte hex private key"),
  CONTRACT_ADDRESS: z.string().refine((v) => isAddress(v), "must be a valid address"),
  CHAIN_ID: z.coerce.number().int().positive().default(84532),
  HF_API_TOKEN: z.string().optional().transform((v) => (v ? v : undefined)),
  HF_MODEL: z.string().default("distilbert/distilbert-base-uncased-finetuned-sst-2-english"),
  SIGNATURE_TTL_SECONDS: z.coerce.number().int().min(30).max(86_400).default(600),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(10),
});

export type Config = {
  port: number;
  corsOrigins: string[];
  signerPrivateKey: string;
  contractAddress: string;
  chainId: number;
  hfApiToken?: string;
  hfModel: string;
  signatureTtlSeconds: number;
  rateLimitPerMinute: number;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid backend configuration:\n${issues}`);
  }
  const e = parsed.data;
  return {
    port: e.PORT,
    corsOrigins: e.CORS_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean),
    signerPrivateKey: e.SIGNER_PRIVATE_KEY,
    contractAddress: e.CONTRACT_ADDRESS,
    chainId: e.CHAIN_ID,
    hfApiToken: e.HF_API_TOKEN,
    hfModel: e.HF_MODEL,
    signatureTtlSeconds: e.SIGNATURE_TTL_SECONDS,
    rateLimitPerMinute: e.RATE_LIMIT_PER_MINUTE,
  };
}
