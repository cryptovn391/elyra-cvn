import assert from "node:assert/strict";
import { test } from "node:test";

import {
  fetchData,
  createRpc,
  type Rpc
} from "./data.js";

import { formatUnits, run } from "./method.js";

const wallet = "0x" + "1".repeat(40);
const token = "0x" + "2".repeat(40);

const head = {
  number: "0x100",
  hash: "0x" + "a".repeat(64),
  timestamp: "0x67760000"
};

const word = (v: bigint) =>
  "0x" + v.toString(16).padStart(64, "0");

const mock: Rpc = async (method, params) => {
  switch (method) {
    case "eth_chainId":
      return "0x1";

    case "eth_getBlockByNumber":
      return head;

    case "eth_getBalance":
      return "0x" +
        (2n * 10n ** 18n).toString(16);

    case "eth_getCode":
      return "0x6000";

    case "eth_call": {
      const call = params[0] as {
        to: string;
        data: string;
      };

      assert.equal(params[1], "0x100");

      if (call.data === "0x313ce567") {
        return word(6n);
      }

      assert.equal(
        call.data,
        "0x70a08231" +
          wallet.slice(2).padStart(64, "0")
      );

      return word(1234567n);
    }

    default:
      throw new Error("Unexpected RPC");
  }
};

test("ETH snapshot", async () => {
  const d = await fetchData(wallet, mock);

  assert.equal(d.eth, 2n * 10n ** 18n);
  assert.equal(d.block, 256n);
});

test("six-decimal token", async () =>
  assert.match(
    await run(wallet + " " + token, mock),
    /balance=1.234567/
  )
);

test("large exact amount", () =>
  assert.equal(
    formatUnits(900719925474099312345n, 6),
    "900719925474099.312345"
  )
);

test("zero balance", () =>
  assert.equal(formatUnits(0n, 18), "0")
);

test("zero token decimals", () =>
  assert.equal(formatUnits(42n, 0), "42")
);

test("invalid request", async () =>
  assert.rejects(
    fetchData("BTC next 3 day", mock),
    /wallet address/
  )
);

test("duplicate token", async () =>
  assert.rejects(
    fetchData(wallet + " " + token + " " + token, mock),
    /Duplicate/
  )
);

test("wrong chain", async () =>
  assert.rejects(
    fetchData(wallet, async () => "0xaa36a7"),
    /mainnet/
  )
);

test("non-contract token", async () =>
  assert.rejects(
    fetchData(wallet + " " + token, async (m, p) =>
      m === "eth_getCode" ? "0x" : mock(m, p)
    ),
    /Contract code/
  )
);

test("invalid ABI return", async () =>
  assert.rejects(
    fetchData(wallet + " " + token, async (m, p) =>
      m === "eth_call" ? "0x" : mock(m, p)
    ),
    /Invalid ABI/
  )
);

test("invalid decimals", async () =>
  assert.rejects(
    fetchData(wallet + " " + token, async (m, p) =>
      m === "eth_call" &&
      (p[0] as any).data === "0x313ce567"
        ? word(256n)
        : mock(m, p)
    ),
    /Invalid token decimals/
  )
);

test("changed block", async () =>
  assert.rejects(
    fetchData(wallet, async (m, p) =>
      m === "eth_getBlockByNumber" &&
      p[0] !== "finalized"
        ? {
            ...head,
            hash: "0x" + "f".repeat(64)
          }
        : mock(m, p)
    ),
    /Block changed/
  )
);

test("RPC error", async () =>
  assert.rejects(
    createRpc(async () =>
      new Response(JSON.stringify({
        id: 1,
        error: {}
      }))
    )("eth_chainId", []),
    /RPC failed/
  )
);

test("excludes invented PnL", async () =>
  assert.match(
    await run(wallet, mock),
    /No token discovery, USD valuation, trading PnL/
  )
);
