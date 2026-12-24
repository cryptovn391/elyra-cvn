/*
 * TEST · runs your method on a real example, without Elyra.
 * Run it with: npm test
 * This script now runs the method on three realistic requests and prints the Markdown reports.
 */
import { run } from "./method.js";

async function main() {
  const requests = [
    "BTC next 3 day",
    "ETH next 5 day",
    "SOL next 1 day"
  ];

  for (const req of requests) {
    console.log(`\n=== Request: ${req} ===\n`);
    try {
      const report = await run(req);
      console.log(report);
    } catch (e) {
      console.error(`Error processing request '${req}':`, e);
    }
  }
}

main();
