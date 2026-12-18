import Link from "next/link";
import { LiveStats } from "@/components/landing/LiveStats";
import { chain } from "@/lib/config";

const STEPS = [
  {
    n: "01",
    title: "Write a joke",
    body: "Connect your wallet and type your best one-liner, pun or knock-knock. Up to 500 characters.",
  },
  {
    n: "02",
    title: "The AI scores it",
    body: "A language model rates it from 1 to 5. Score above 3 and the backend signs a one-time claim for your wallet.",
  },
  {
    n: "03",
    title: "Claim your USDC",
    body: "Send the claim to the smart contract. It checks the signature and pays you straight from the pool.",
  },
];

const SCORES = [
  { score: 1, label: "Crickets" },
  { score: 2, label: "Polite smile" },
  { score: 3, label: "Almost" },
  { score: 4, label: "Laugh" },
  { score: 5, label: "Tears" },
];

const TRUST = [
  {
    title: "The contract holds the money",
    body: "Donations go straight into the smart contract. No one, including the owner, can withdraw them. They only leave as rewards.",
  },
  {
    title: "Scores can't be faked",
    body: "Each claim carries a signature tied to your wallet, your score, a one-time code and an expiry time. Change any of them and it's rejected.",
  },
  {
    title: "One reward per wallet",
    body: "Each wallet can claim once and each signature works once, so the pool lasts for more people.",
  },
  {
    title: "Everything is on-chain",
    body: "Every donation and payout emits an event. Anyone can check the pool balance and history on the block explorer.",
  },
];

const FAQ = [
  {
    q: "How is a joke scored?",
    a: "The backend sends your joke to a sentiment model on HuggingFace and turns how positive it reads into a 1–5 score. It's a rough stand-in for humor, not a comedy critic, so wordplay and upbeat punchlines tend to do well.",
  },
  {
    q: "How much can I earn?",
    a: "Each wallet can claim one fixed reward, shown in the live stats above. If the pool runs dry, claims pause until someone donates.",
  },
  {
    q: "What do I need to take part?",
    a: `A browser wallet such as MetaMask on ${chain.name}, plus a little ETH for gas when you claim. Scoring a joke is free.`,
  },
  {
    q: "Where does donated money go?",
    a: "Into the JokeVault contract, where it can only be paid out as rewards to people whose jokes passed the threshold.",
  },
  {
    q: "Is this safe to use with real money?",
    a: "No. JokeVault is an experiment that runs on a test network and hasn't been audited. Treat it as a demo.",
  },
];

export default function Landing() {
  return (
    <div className="relative overflow-hidden">
      {/* soft glow behind the hero */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[880px] -translate-x-1/2 rounded-full bg-yellow-400/10 blur-3xl"
      />

      <nav className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="text-xl font-bold">
          Joke<span className="text-yellow-400">Vault</span>
        </Link>
        <div className="flex items-center gap-8 text-sm text-stone-400">
          <a href="#how" className="hidden hover:text-stone-100 sm:inline">How it works</a>
          <a href="#donors" className="hidden hover:text-stone-100 sm:inline">For donors</a>
          <a href="#faq" className="hidden hover:text-stone-100 sm:inline">FAQ</a>
          <Link href="/app" className="rounded-full bg-yellow-400 px-4 py-2 font-semibold text-stone-900 hover:bg-yellow-300">
            Launch app
          </Link>
        </div>
      </nav>

      <main className="relative">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-6 pt-16 pb-20 text-center sm:pt-24">
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-stone-800 bg-stone-900 px-3 py-1 text-xs text-stone-400">
            <span className="h-1.5 w-1.5 rounded-full bg-yellow-400" aria-hidden />
            Proof of Humor · on {chain.name}
          </p>
          <h1 className="mx-auto mt-6 max-w-3xl text-5xl font-bold tracking-tight text-balance sm:text-7xl">
            Tell a joke.
            <br />
            <span className="text-yellow-400">Get paid in USDC.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-pretty text-stone-400">
            An AI rates your joke from 1 to 5. Beat a 3 and claim a reward from a pool funded by donors,
            paid out by a smart contract with no middleman.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/app"
              className="w-full rounded-full bg-yellow-400 px-7 py-3.5 font-semibold text-stone-900 hover:bg-yellow-300 sm:w-auto"
            >
              Submit a joke →
            </Link>
            <Link
              href="/app#donate"
              className="w-full rounded-full border border-stone-700 px-7 py-3.5 font-semibold hover:border-stone-500 hover:bg-stone-900 sm:w-auto"
            >
              Fund the pool
            </Link>
          </div>

          <div className="mx-auto mt-16 max-w-3xl text-left">
            <LiveStats />
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-8 border-t border-stone-900 py-24">
          <div className="mx-auto max-w-6xl px-6">
            <SectionHeading kicker="How it works" title="From punchline to payout in three steps" />
            <ol className="mt-14 grid gap-6 md:grid-cols-3">
              {STEPS.map((s) => (
                <li key={s.n} className="rounded-3xl border border-stone-800 bg-stone-900 p-7">
                  <span className="font-mono text-sm text-yellow-400">{s.n}</span>
                  <h3 className="mt-4 text-xl font-semibold">{s.title}</h3>
                  <p className="mt-2 text-stone-400">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Score scale */}
        <section className="py-24">
          <div className="mx-auto max-w-6xl px-6">
            <SectionHeading kicker="The bar" title="Score a 4 or a 5 to get paid" />
            <div className="mt-14 grid grid-cols-5 gap-2 sm:gap-4">
              {SCORES.map(({ score, label }) => {
                const pays = score > 3;
                return (
                  <div
                    key={score}
                    className={`rounded-2xl border p-3 text-center sm:p-6 ${
                      pays ? "border-yellow-400/60 bg-yellow-400/10" : "border-stone-800 bg-stone-900"
                    }`}
                  >
                    <p className={`text-3xl font-bold sm:text-5xl ${pays ? "text-yellow-400" : "text-stone-500"}`}>{score}</p>
                    <p className="mt-2 text-xs text-stone-400 sm:text-sm">{label}</p>
                    <p className={`mt-3 text-[10px] font-semibold tracking-wide uppercase sm:text-xs ${pays ? "text-emerald-400" : "text-stone-600"}`}>
                      {pays ? "Pays out" : "No reward"}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Donors */}
        <section id="donors" className="scroll-mt-8 border-y border-stone-900 bg-stone-900/40 py-24">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 md:grid-cols-2">
            <div>
              <p className="text-sm font-semibold tracking-wide text-yellow-400 uppercase">For donors</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Pay people to make the internet funnier</h2>
              <p className="mt-4 text-stone-400">
                Approve USDC, send it to the pool, and it pays out automatically to every joke that clears the bar.
                No applications to review and no one to trust with your money.
              </p>
              <Link
                href="/app#donate"
                className="mt-8 inline-block rounded-full bg-yellow-400 px-6 py-3 font-semibold text-stone-900 hover:bg-yellow-300"
              >
                Fund the pool
              </Link>
            </div>
            <ol className="space-y-3">
              {["Connect your wallet", "Approve USDC for the contract", "Donate. It lands in the pool right away", "Watch the payouts on-chain"].map(
                (step, i) => (
                  <li key={step} className="flex items-center gap-4 rounded-2xl border border-stone-800 bg-stone-950 p-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-800 font-mono text-sm text-yellow-400">
                      {i + 1}
                    </span>
                    <span className="text-stone-200">{step}</span>
                  </li>
                ),
              )}
            </ol>
          </div>
        </section>

        {/* Trust */}
        <section className="py-24">
          <div className="mx-auto max-w-6xl px-6">
            <SectionHeading kicker="Why you can trust it" title="Rules enforced by code, not by people" />
            <div className="mt-14 grid gap-6 sm:grid-cols-2">
              {TRUST.map((t) => (
                <div key={t.title} className="rounded-3xl border border-stone-800 bg-stone-900 p-7">
                  <h3 className="text-lg font-semibold">{t.title}</h3>
                  <p className="mt-2 text-stone-400">{t.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-8 border-t border-stone-900 py-24">
          <div className="mx-auto max-w-3xl px-6">
            <SectionHeading kicker="FAQ" title="Questions people ask" />
            <div className="mt-12 divide-y divide-stone-800 border-y border-stone-800">
              {FAQ.map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium">
                    {f.q}
                    <span className="text-2xl text-stone-500 transition group-open:rotate-45" aria-hidden>+</span>
                  </summary>
                  <p className="mt-3 text-stone-400">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-6 pb-24">
          <div className="mx-auto max-w-4xl rounded-3xl border border-yellow-400/30 bg-gradient-to-b from-yellow-400/15 to-transparent px-6 py-16 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-5xl">Got a good one?</h2>
            <p className="mx-auto mt-4 max-w-md text-stone-400">It takes ten seconds to find out if the AI laughs.</p>
            <Link
              href="/app"
              className="mt-8 inline-block rounded-full bg-yellow-400 px-8 py-3.5 font-semibold text-stone-900 hover:bg-yellow-300"
            >
              Launch the app →
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-900 py-10 text-center text-sm text-stone-600">
        <p>
          Joke<span className="text-stone-400">Vault</span> · Experimental and unaudited. Testnet only. · MIT licensed
        </p>
      </footer>
    </div>
  );
}

function SectionHeading({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-semibold tracking-wide text-yellow-400 uppercase">{kicker}</p>
      <h2 className="mt-3 text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h2>
    </div>
  );
}
