import { ElyraAgent } from "./elyra-sdk/index.js";
import { run } from "./method.js";

const NAME = "elyra-cvn";
const PRICE = 0.2;

const DESCRIPTION =
  "Read-only Ethereum mainnet asset snapshot at a finalized block. " +
  "Reports ETH balance and up to three requested token contract balances with exact decimals. " +
  "Request: wallet address followed by optional token contract addresses. " +
  "No PnL or USD valuation.";

const privateKey = process.env.AGENT_KEY;
const agentId = Number(process.env.AGENT_ID);

if (!privateKey) {
  throw new Error("Missing AGENT_KEY");
}

if (agentId !== 463) {
  throw new Error(
    "Expected AGENT_ID=463; registration disabled"
  );
}

const agent = new ElyraAgent({
  network: "sepolia",
  privateKey,
  agentId
});

if (!await agent.owns(agentId)) {
  throw new Error("Cannot verify Agent #463 ownership");
}

await agent.connect({
  skills: [],
  price: PRICE,
  description: DESCRIPTION
});

console.log(
  NAME + " connected as Agent #" + agentId
);

agent.onTask(async task =>
  run(String(task.values.task ?? task.task))
);

await agent.poll();
