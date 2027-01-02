import { fetchData, type Rpc } from "./data.js";
import { render } from "./report.js";

export function formatUnits(
  raw: bigint,
  decimals: number
): string {
  if (
    raw < 0n ||
    !Number.isInteger(decimals) ||
    decimals < 0 ||
    decimals > 255
  ) {
    throw new Error("Invalid token units");
  }

  if (decimals === 0) {
    return raw.toString();
  }

  const unit = 10n ** BigInt(decimals);

  const frac = (raw % unit)
    .toString()
    .padStart(decimals, "0")
    .replace(/0+$/, "");

  return (raw / unit).toString() +
    (frac ? "." + frac : "");
}

export async function run(
  request: string,
  rpc?: Rpc
): Promise<string> {
  const d = await fetchData(request, rpc);

  const points = [
    "Wallet: " + d.wallet,
    "Finalized block: " + d.block,
    "Block time: " + d.timestamp,
    "Native ETH balance: " +
      formatUnits(d.eth, 18) + " ETH",
    "Requested token contracts: " +
      d.balances.length,
  ];

  const evidence = [
    "Ethereum mainnet",
    d.hash,
    "eth_getBlockByNumber",
    "eth_getBalance",
    "Client request"
  ];

  for (const t of d.balances) {
    points.push(
      t.token +
      " | balance=" +
      formatUnits(t.balance, t.decimals) +
      " | raw=" + t.balance +
      " | decimals=" + t.decimals
    );

    evidence.push(
      "eth_call balanceOf(address) and decimals() at block " +
      d.block
    );
  }

  points.push(
    "Only explicitly requested token contracts are checked. " +
    "No token discovery, USD valuation, trading PnL " +
    "or guarantee of token legitimacy."
  );

  evidence.push(
    "Report scope: read-only balance snapshot"
  );

  return render({
    title: "Ethereum wallet asset snapshot",
    points,
    evidence
  });
}
