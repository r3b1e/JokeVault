/** Humor score on a 1–5 scale. */
export type HumorScore = 1 | 2 | 3 | 4 | 5;

export interface Scorer {
  readonly name: string;
  score(joke: string): Promise<HumorScore>;
}

export class ScoringError extends Error {}

/** Maps a probability in [0,1] to a 1–5 score. */
export function probabilityToScore(p: number): HumorScore {
  if (!Number.isFinite(p)) throw new ScoringError("Invalid probability from model");
  const clamped = Math.min(1, Math.max(0, p));
  return (1 + Math.round(clamped * 4)) as HumorScore;
}

type Label = { label: string; score: number };

/** Extracts P(positive) from a HuggingFace text-classification response. */
export function positiveProbability(body: unknown): number {
  const labels: unknown = Array.isArray(body) && Array.isArray(body[0]) ? body[0] : body;
  if (!Array.isArray(labels)) throw new ScoringError("Unexpected model response shape");
  const items = labels.filter(
    (l): l is Label => typeof l === "object" && l !== null && typeof l.label === "string" && typeof l.score === "number",
  );
  const pos = items.find((l) => /^(positive|label_1)$/i.test(l.label));
  if (pos) return pos.score;
  const neg = items.find((l) => /^(negative|label_0)$/i.test(l.label));
  if (neg) return 1 - neg.score;
  throw new ScoringError("Model response has no positive/negative label");
}

/** Scores jokes with a HuggingFace sentiment model (positive sentiment → funnier). */
export class HuggingFaceScorer implements Scorer {
  readonly name = "huggingface";

  constructor(
    private readonly token: string,
    private readonly model: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs = 15_000,
  ) {}

  async score(joke: string): Promise<HumorScore> {
    const url = `https://router.huggingface.co/hf-inference/models/${this.model}`;
    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ inputs: joke }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      throw new ScoringError(`AI service unreachable: ${(err as Error).message}`);
    }
    if (!res.ok) throw new ScoringError(`AI service returned HTTP ${res.status}`);
    return probabilityToScore(positiveProbability(await res.json()));
  }
}

/**
 * Deterministic offline scorer for local development only — used when no HF token is set.
 * Not a real humor model; never rely on it with real funds.
 */
export class HeuristicScorer implements Scorer {
  readonly name = "heuristic-dev";

  async score(joke: string): Promise<HumorScore> {
    const text = joke.trim();
    let points = 1;
    if (text.length >= 20) points++;
    if (/[?!]/.test(text) || /\n/.test(text)) points++; // setup / punchline shape
    if (/\b(because|why|walks into|knock knock|what do you call)\b/i.test(text)) points++;
    if (/(haha|lol|😂|🤣)/i.test(text)) points++;
    return Math.min(5, points) as HumorScore;
  }
}
