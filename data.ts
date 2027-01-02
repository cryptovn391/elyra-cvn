export type Rpc = (
  method: string,
  params: unknown[]
) => Promise<unknown>;

const ADDRESS = /^0x[0-9a-f]{40}$/i;
const WORD = /^0x[0-9a-f]{64}$/i;

export function createRpc(http = fetch): Rpc {
  let id = 0;

  return async (method, params) => {
    const requestId = ++id;

    const res = await http(
      process.env.RPC_URL ||
        "https://ethereum-rpc.publicnode.com",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: requestId,
          method,
          params
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!res.ok) {
      throw new Error("RPC HTTP " + res.status);
    }

    const body = await res.json();

    if (
      !body ||
      body.id !== requestId ||
      body.error ||
      !("result" in body)
    ) {
      throw new Error("RPC failed: " + method);
    }

    return body.result;
  };
}

function quantity(v: unknown): bigint {
  if (
    typeof v !== "string" ||
    !/^0x[0-9a-f]+$/i.test(v)
  ) {
    throw new Error("Invalid RPC quantity");
  }

  return BigInt(v);
}

function abiUint(v: unknown): bigint {
  if (typeof v !== "string" || !WORD.test(v)) {
    throw new Error("Invalid ABI uint256 result");
  }

  return BigInt(v);
}

export async function fetchData(
  request: string,
  rpc = createRpc()
) {
  const parts = request.trim()
    .replace(/^wallet\s+/i, "")
    .split(/\s+/);

  if (
    parts.length < 1 ||
    parts.length > 4 ||
    parts.some(x => !ADDRESS.test(x))
  ) {
    throw new Error(
      "Use wallet address followed by up to three token contracts"
    );
  }

  const [wallet, ...tokens] =
    parts.map(x => x.toLowerCase());

  if (new Set(tokens).size !== tokens.length) {
    throw new Error("Duplicate token contracts");
  }

  if (quantity(await rpc("eth_chainId", [])) !== 1n) {
    throw new Error("Expected Ethereum mainnet");
  }

  const head = await rpc(
    "eth_getBlockByNumber",
    ["finalized", false]
  ) as any;

  if (
    !head ||
    typeof head.hash !== "string" ||
    !WORD.test(head.hash)
  ) {
    throw new Error("Finalized block unavailable");
  }

  const block = quantity(head.number);
  const tag = "0x" + block.toString(16);

  const timestamp = new Date(
    Number(quantity(head.timestamp)) * 1000
  ).toISOString();

  const eth = quantity(
    await rpc("eth_getBalance", [wallet, tag])
  );

  const balances = await Promise.all(
    tokens.map(async token => {
      const code = await rpc(
        "eth_getCode",
        [token, tag]
      );

      if (
        typeof code !== "string" ||
        !/^0x(?:[0-9a-f]{2})+$/i.test(code)
      ) {
        throw new Error(
          "Contract code unavailable: " + token
        );
      }

      const [balance, decimals] = await Promise.all([
        rpc("eth_call", [{
          to: token,
          data:
            "0x70a08231" +
            wallet.slice(2).padStart(64, "0")
        }, tag]),

        rpc("eth_call", [{
          to: token,
          data: "0x313ce567"
        }, tag]),
      ]);

      const d = abiUint(decimals);

      if (d > 255n) {
        throw new Error("Invalid token decimals");
      }

      return {
        token,
        balance: abiUint(balance),
        decimals: Number(d)
      };
    })
  );

  const check = await rpc(
    "eth_getBlockByNumber",
    [tag, false]
  ) as any;

  if (
    !check ||
    check.hash !== head.hash ||
    quantity(check.number) !== block
  ) {
    throw new Error("Block changed during read");
  }

  return {
    wallet,
    block,
    hash: head.hash,
    timestamp,
    eth,
    balances
  };
}
