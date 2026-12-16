import { describe, expect, it, vi } from "vitest";
import { HeuristicScorer, HuggingFaceScorer, ScoringError, positiveProbability, probabilityToScore } from "../src/scoring.js";

describe("probabilityToScore", () => {
  it.each([
    [0, 1], [0.1, 1], [0.2, 2], [0.5, 3], [0.6, 3], [0.7, 4], [0.9, 5], [1, 5], [-1, 1], [2, 5],
  ])("p=%s → %s", (p, expected) => expect(probabilityToScore(p)).toBe(expected));

  it("rejects NaN", () => expect(() => probabilityToScore(NaN)).toThrow(ScoringError));
});

describe("positiveProbability", () => {
  it("reads nested HF response", () => {
    expect(positiveProbability([[{ label: "POSITIVE", score: 0.8 }, { label: "NEGATIVE", score: 0.2 }]])).toBe(0.8);
  });
  it("reads flat response and LABEL_n names", () => {
    expect(positiveProbability([{ label: "LABEL_1", score: 0.3 }])).toBe(0.3);
  });
  it("derives from negative only", () => {
    expect(positiveProbability([{ label: "NEGATIVE", score: 0.25 }])).toBe(0.75);
  });
  it("throws on unknown shape", () => {
    expect(() => positiveProbability({ error: "loading" })).toThrow(ScoringError);
    expect(() => positiveProbability([{ label: "neutral", score: 1 }])).toThrow(ScoringError);
  });
});

describe("HuggingFaceScorer", () => {
  it("calls the router endpoint with the token and maps the result", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([[{ label: "POSITIVE", score: 0.95 }]]), { status: 200 }));
    const scorer = new HuggingFaceScorer("hf_test", "some/model", fetchMock as unknown as typeof fetch);
    await expect(scorer.score("a joke")).resolves.toBe(5);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://router.huggingface.co/hf-inference/models/some/model");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer hf_test");
    expect(JSON.parse(init.body as string)).toEqual({ inputs: "a joke" });
  });

  it("throws ScoringError on HTTP error", async () => {
    const scorer = new HuggingFaceScorer("t", "m", (async () => new Response("busy", { status: 503 })) as typeof fetch);
    await expect(scorer.score("x")).rejects.toThrow(ScoringError);
  });

  it("throws ScoringError on network failure", async () => {
    const scorer = new HuggingFaceScorer("t", "m", (async () => { throw new Error("ECONNRESET"); }) as typeof fetch);
    await expect(scorer.score("x")).rejects.toThrow(ScoringError);
  });
});

describe("HeuristicScorer", () => {
  it("is deterministic and within 1–5", async () => {
    const s = new HeuristicScorer();
    const joke = "Why did the chicken cross the road? Because it was bored lol";
    const a = await s.score(joke);
    expect(a).toBe(await s.score(joke));
    expect(a).toBeGreaterThanOrEqual(1);
    expect(a).toBeLessThanOrEqual(5);
    expect(await s.score("meh")).toBe(1);
  });
});
