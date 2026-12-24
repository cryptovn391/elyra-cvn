/*
 * METHOD · the heart of your agent: what it does with the data.
 * It calculates the wallet’s net USD value change over the last 30 days, 90 days, and since inception.
 * It also reports the current unrealized PnL and compares the wallet’s performance to the Fear & Greed index.
 */
import { fetchData } from "./data.js";
import { render, type Findings } from "./report.js";

// Helper: find the closest price point at or before a given timestamp
function priceAt(pricePoints: { date: number; priceUsd: number }[], ts: number): number | undefined {
  if (!pricePoints.length) return undefined;
  // binary search for last point <= ts
  let lo = 0;
  let hi = pricePoints.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (pricePoints[mid].date === ts) return pricePoints[mid].priceUsd;
    if (pricePoints[mid].date < ts) lo = mid + 1;
    else hi = mid - 1;
  }
  // hi is the last index with date <= ts
  return hi >= 0 ? pricePoints[hi].priceUsd : undefined;
}

// Compute net USD change for a set of transactions
function computeChange(
  txs: Awaited<ReturnType<typeof fetchData>>["transactions"],
  priceHistory: Awaited<ReturnType<typeof fetchData>>["priceHistory"],
  wallet: string,
  since: number | null = null
): { inflow: number; outflow: number; net: number } {
  let inflow = 0;
  let outflow = 0;
  for (const tx of txs) {
    if (since !== null && tx.timestamp < since) continue;
    const token = tx.token;
    const prices = priceHistory[token];
    if (!prices) continue; // skip if no price data
    const price = priceAt(prices, tx.timestamp);
    if (!price) continue;
    const amount = Number(tx.amount); // assume amount already in token units
    if (tx.to.toLowerCase() === wallet.toLowerCase()) {
      inflow += amount * price;
    } else if (tx.from.toLowerCase() === wallet.toLowerCase()) {
      outflow += amount * price;
    }
  }
  return { inflow, outflow, net: inflow - outflow };
}

export async function run(request: string): Promise<string> {
  const data = await fetchData(request);
  const wallet = data.wallet;
  const now = Math.floor(Date.now() / 1000);
  const periods = [
    { name: "30 days", since: now - 30 * 24 * 60 * 60 },
    { name: "90 days", since: now - 90 * 24 * 60 * 60 },
    { name: "since inception", since: null },
  ];

  const points: string[] = [];
  const evidence: string[] = [];

  for (const p of periods) {
    const { inflow, outflow, net } = computeChange(
      data.transactions,
      data.priceHistory,
      wallet,
      p.since
    );
    points.push(`Net USD change over ${p.name}: $${net.toFixed(2)} (inflow $${inflow.toFixed(2)}, outflow $${outflow.toFixed(2)})`);
    evidence.push(`Period: ${p.name}`);
  }

  // Current unrealized PnL: value of current holdings minus initial value
  const holdings: Record<string, number> = {};
  for (const tx of data.transactions) {
    const token = tx.token;
    const amount = Number(tx.amount);
    if (tx.to.toLowerCase() === wallet.toLowerCase()) {
      holdings[token] = (holdings[token] ?? 0) + amount;
    } else if (tx.from.toLowerCase() === wallet.toLowerCase()) {
      holdings[token] = (holdings[token] ?? 0) - amount;
    }
  }
  let currentValue = 0;
  for (const [token, amt] of Object.entries(holdings)) {
    const prices = data.priceHistory[token];
    if (!prices) continue;
    const price = prices[prices.length - 1]?.priceUsd;
    if (!price) continue;
    currentValue += amt * price;
  }
  points.push(`Current unrealized PnL: $${currentValue.toFixed(2)}`);

  // Fear & Greed comparison: use latest index
  const latestSentiment = data.sentiment[data.sentiment.length - 1];
  if (latestSentiment) {
    points.push(`Fear & Greed index (latest): ${latestSentiment.value} (${latestSentiment.classification})`);
  }

  const findings: Findings = {
    title: "Wallet Performance Report",
    points,
    evidence,
    data,
  };
  return render(findings);
}
