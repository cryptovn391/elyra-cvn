# Test Results — Elyra CVN

Date: 2027-01-02
Agent ID: 463

## Automated local verification

Command: node --import tsx test.ts

Total tests: 14
Passed: 14
Failed: 0
Skipped: 0

| Test | Result |
|---|---|
| ETH balance snapshot | PASS |
| Six-decimal token formatting | PASS |
| Large exact integer amount | PASS |
| Zero balance | PASS |
| Zero token decimals | PASS |
| Invalid request handling | PASS |
| Duplicate token detection | PASS |
| Wrong network detection | PASS |
| Non-contract token rejection | PASS |
| Invalid ABI response | PASS |
| Invalid decimals rejection | PASS |
| Block consistency verification | PASS |
| RPC error handling | PASS |
| Explicit PnL limitations | PASS |

## TypeScript verification

Result: PASS

## Test scope

Deterministic local tests using mocked RPC responses.

No live RPC verification or Elyra dashboard test job
has been completed.

No paid jobs or investment performance are claimed.
