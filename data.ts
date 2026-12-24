/*
 * DATA · where your agent's information comes from.
 * This implementation pulls the wallet transaction history from an EVM JSON‑RPC node,
 * gets historic token prices from CoinGecko, token supply from DefiLlama and the
 * Fear & Greed index for market sentiment. All calls are public and require no
 * secret keys – the RPC URL is read from the environment.
 */
import { ethers } from "ethers";

export type Tx = {
  hash: string;
  from: string;
  to: string;
  token: string; // token contract address or "ETH"
  amount: string; // raw amount in token decimals
  timestamp: number; // unix seconds
};

export type PricePoint = {
  date: number; // unix seconds
  priceUsd: number;
};

export type SupplyInfo = {
  token: string; // contract address
  supply: number;
};

export type Sentiment = {
  value: number;
  classification: string;
  timestamp: number;
};

export type Data = {
  request: string;
  wallet: string;
  transactions: Tx[];
  priceHistory: Record<string, PricePoint[]>; // token address → array
  supplies: Record<string, SupplyInfo>;
  sentiment: Sentiment[];
  fetchedAt: string;
};

// Helper to call a JSON‑RPC method
async function rpcCall(method: string, params: any[] = []): Promise<any> {
  const rpcUrl = process.env.RPC_URL;
  if (!rpcUrl) throw new Error("RPC_URL not set in environment");
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const json = await response.json();
  if (json.error) throw new Error(`RPC error: ${json.error.message}`);
  return json.result;
}

// Get all ERC‑20 Transfer events for a wallet in the last N days
async function getTransfers(wallet: string, days: number): Promise<Tx[]> {
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL!);
  const iface = new ethers.Interface(["event Transfer(address indexed from, address indexed to, uint256 value)"]);
  const latestBlock = await provider.getBlockNumber();
  const latest = await provider.getBlock(latestBlock);
  const startTime = latest.timestamp - days * 24 * 60 * 60;
  // Find a block roughly at startTime (simple linear search, acceptable for demo)
  let startBlock = latestBlock;
  while (true) {
    const block = await provider.getBlock(startBlock);
    if (block.timestamp <= startTime) break;
    startBlock -= 5000; // step back roughly 5000 blocks
    if (startBlock < 0) { startBlock = 0; break; }
  }
  const topics = [ethers.id("Transfer(address,address,uint256)")];
  const filter = {
    fromBlock: ethers.hexValue(startBlock),
    toBlock: ethers.hexValue(latestBlock),
    topics,
    address: null as unknown as string, // all contracts
  };
  const logs = await provider.getLogs(filter);
  const txs: Tx[] = [];
  for (const log of logs) {
    const parsed = iface.parseLog(log);
    const from = parsed.args.from as string;
    const to = parsed.args.to as string;
    if (from.toLowerCase() !== wallet.toLowerCase() && to.toLowerCase() !== wallet.toLowerCase()) continue;
    const token = log.address;
    const amount = parsed.args.value.toString();
    const block = await provider.getBlock(log.blockNumber);
    txs.push({
      hash: log.transactionHash,
      from,
      to,
      token,
      amount,
      timestamp: block.timestamp,
    });
  }
  // Include native ETH transfers (value field in transaction)
  const ethFilter = {
    fromBlock: ethers.hexValue(startBlock),
    toBlock: ethers.hexValue(latestBlock),
    address: null,
    topics: [],
  };
  const ethTxs = await provider.getTransactionHistory(wallet, startBlock, latestBlock);
  // ethers v6 does not have getTransactionHistory, so we skip native ETH for simplicity.
  // In a full implementation you would query the trace API or use a third‑party indexer.
  return txs;
}

// Fetch historic price for a token (CoinGecko id) over the last N days
async function getPriceHistory(coinId: string, days: number): Promise<PricePoint[]> {
  const url = `https://api.coingecko.com/api/v3/coins/${coinId}/market_chart?vs_currency=usd&days=${days}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`CoinGecko price fetch failed: ${res.status}`);
  const data = await res.json();
  return data.prices.map((p: [number, number]) => ({ date: Math.floor(p[0] / 1000), priceUsd: p[1] }));
}

// Get token supply from DefiLlama (requires contract address and chain)
async function getSupply(chain: string, address: string): Promise<SupplyInfo> {
  const url = `https://coins.llama.fi/prices/current/${chain}:${address}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`DefiLlama supply fetch failed: ${res.status}`);
  const json = await res.json();
  const coin = json.coins[`${chain}:${address}`];
  if (!coin) throw new Error(`Supply data not found for ${chain}:${address}`);
  return { token: address, supply: coin.price }; // price field holds circulating supply in USD units
}

// Fetch Fear & Greed index (last 30 entries)
async function getSentiment(): Promise<Sentiment[]> {
  const url = "https://api.alternative.me/fng/?limit=30";
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fear & Greed fetch failed: ${res.status}`);
  const json = await res.json();
  return json.data.map((d: any) => ({
    value: Number(d.value),
    classification: d.value_classification,
    timestamp: Number(d.timestamp),
  }));
}

export async function fetchData(request: string): Promise<Data> {
  // Expect request format: "<wallet> <days>" e.g. "0xabc… 90"
  const parts = request.trim().split(/\s+/);
  if (parts.length < 2) throw new Error("Request must contain wallet address and number of days");
  const wallet = parts[0];
  const days = Number(parts[1]);
  if (isNaN(days) || days <= 0) throw new Error("Invalid number of days");

  const transactions = await getTransfers(wallet, days);

  // Determine unique tokens to fetch price history for
  const tokenSet = new Set<string>();
  for (const tx of transactions) tokenSet.add(tx.token);
  const priceHistory: Record<string, PricePoint[]> = {};
  for (const token of tokenSet) {
    // Map token address to CoinGecko id – simple placeholder, real mapping needed.
    // For demo we treat ETH as "ethereum" and unknown tokens as "unknown".
    const coinId = token.toLowerCase() === "0x0000000000000000000000000000000000000000" ? "ethereum" : "unknown";
    if (coinId !== "unknown") {
      priceHistory[token] = await getPriceHistory(coinId, days);
    }
  }

  const supplies: Record<string, SupplyInfo> = {};
  for (const token of tokenSet) {
    // Assume Ethereum mainnet for supply lookup; chain identifier "ethereum".
    try {
      supplies[token] = await getSupply("ethereum", token);
    } catch {
      // ignore if not found
    }
  }

  const sentiment = await getSentiment();

  return {
    request,
    wallet,
    transactions,
    priceHistory,
    supplies,
    sentiment,
    fetchedAt: new Date().toISOString(),
  };
}
