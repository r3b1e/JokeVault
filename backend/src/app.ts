import cors from "cors";
import { isAddress } from "ethers";
import express, { type ErrorRequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import type { ClaimSigner } from "./signer.js";
import { ScoringError, type Scorer } from "./scoring.js";

/** Must match JokeVault.SCORE_THRESHOLD: a score strictly greater is rewarded. */
export const SCORE_THRESHOLD = 3;

export const scoreRequestSchema = z.object({
  joke: z
    .string()
    .trim()
    .min(5, "Joke must be at least 5 characters")
    .max(500, "Joke must be at most 500 characters"),
  address: z.string().refine((v) => isAddress(v), "Invalid wallet address"),
});

export type AppDeps = {
  scorer: Scorer;
  signer: ClaimSigner;
  corsOrigins: string[];
  rateLimitPerMinute: number;
};

export function createApp({ scorer, signer, corsOrigins, rateLimitPerMinute }: AppDeps) {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: corsOrigins }));
  app.use(express.json({ limit: "10kb" }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true, scorer: scorer.name, signer: signer.address, domain: signer.typedDataDomain });
  });

  const limiter = rateLimit({
    windowMs: 60_000,
    limit: rateLimitPerMinute,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many requests, slow down." },
  });

  app.post("/score", limiter, async (req, res, next) => {
    const parsed = scoreRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
      return;
    }
    const { joke, address } = parsed.data;
    try {
      const score = await scorer.score(joke);
      const eligible = score > SCORE_THRESHOLD;
      const claim = eligible ? await signer.sign(address, score) : null;
      res.json({ score, threshold: SCORE_THRESHOLD, eligible, scorer: scorer.name, claim });
    } catch (err) {
      next(err);
    }
  });

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ScoringError) {
      res.status(502).json({ error: "AI scoring is unavailable right now. Please try again." });
      return;
    }
    if (err?.type === "entity.parse.failed") {
      res.status(400).json({ error: "Malformed JSON body" });
      return;
    }
    if (err?.type === "entity.too.large") {
      res.status(413).json({ error: "Request body too large" });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  };
  app.use(errorHandler);

  return app;
}
