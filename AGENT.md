# Elyra CVN — Ethereum Asset Snapshot

## What it does

A read-only Ethereum wallet analysis agent that reports
native ETH balances and balances of explicitly requested
token contracts at a finalized blockchain block.

Supports up to three token contracts per request.

Agent ID: 463
Network: Sepolia
Price: 0.2 tUSDC per job.

## Method

- Validate wallet and token contract addresses.
- Verify Ethereum mainnet chain identity.
- Select a finalized Ethereum block.
- Retrieve the native ETH balance.
- Verify that requested token contracts contain code.
- Read balanceOf and decimals directly from each contract.
- Convert raw balances using exact integer arithmetic.
- Verify block consistency and generate a Markdown report.

## Data

Ethereum mainnet public JSON-RPC.

https://ethereum-rpc.publicnode.com

Methods:
- eth_chainId
- eth_getBlockByNumber
- eth_getBalance
- eth_getCode
- eth_call

## What I changed

Replaced unsupported library calls and unreliable
historical PnL calculations.

Implemented contract-specific decimal conversion,
finalized block validation and 14 automated tests.

Preserved the existing agent identity and Elyra SDK.

## Limits

Only explicitly requested token contracts are checked.
No automatic token discovery or USD valuations.
Contract responses do not establish token legitimacy.

No automated trading, historical PnL or investment returns.
Live RPC and Elyra test job verification remain pending.
