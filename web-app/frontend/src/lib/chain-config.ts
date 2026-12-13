/**
 * lib/chain-config.ts - which chain to read, and how to reach it.
 *
 * The network, the chain id and the two contract addresses are pinned into the
 * page at build time (D93, which replaced D58's `GET /api/public/config`), like
 * the root CA: a verifier must not learn which contract to trust from the
 * registry server whose output it is checking. After a redeploy the frontend
 * has to be rebuilt (or the dev server restarted).
 *
 * ⚠️ THE RPC URL IS NOT PINNED, AND MUST NOT BE. The backend's may carry a
 *    provider key, and the bundle is a published document. The transport is
 *    chosen HERE, from the chain id alone — mirroring the two-chain list in
 *    features/government/wallet/wallet-config.ts so the two portals cannot
 *    drift onto different endpoints.
 *
 * Reads only. There is no wallet and no connector on a resident page: verifying
 * on chain is an `eth_call`, which costs nothing and signs nothing (D61).
 */

import {
  type Address,
  type Chain,
  type PublicClient,
  createPublicClient,
  http,
  isAddress,
} from 'viem';
import { hardhat, sepolia } from 'viem/chains';

export interface PublicChainConfig {
  network: string;
  chainId: number;
  contracts: {
    RootRegistry: Address;
    LandRegistryVerifier: Address;
  };
}

/**
 * The config `next.config.ts` pinned from `blockchain/deployments/<CHAIN_NETWORK>.json`.
 * `process.env.PINNED_CHAIN_CONFIG` is spelled out in full: Next replaces only that exact expression.
 */
export function pinnedChainConfig(
  raw: string | undefined = process.env.PINNED_CHAIN_CONFIG,
): PublicChainConfig {
  if (!raw) {
    throw new Error(
      'This build has no chain config: blockchain/deployments/<CHAIN_NETWORK>.json was missing ' +
        'when it was built. Deploy the contracts, then rebuild (or restart the dev server).',
    );
  }
  const config = JSON.parse(raw) as PublicChainConfig;
  const { RootRegistry, LandRegistryVerifier } = config.contracts ?? {};
  if (
    !Number.isInteger(config.chainId) ||
    !isAddress(RootRegistry ?? '', { strict: false }) ||
    !isAddress(LandRegistryVerifier ?? '', { strict: false })
  ) {
    throw new Error(`The pinned chain config is malformed: ${raw}`);
  }
  return config;
}

/**
 * A browser-reachable RPC endpoint for a chain id.
 *
 * Deliberately NOT pinned: see the file header. A chain
 * this build has no endpoint for throws rather than silently falling back,
 * because the failure a verifier must never see is a check quietly reported
 * against the wrong chain.
 */
export function rpcUrlForChain(chainId: number): string {
  switch (chainId) {
    case hardhat.id:
      return 'http://127.0.0.1:8545';
    case sepolia.id:
      return (
        process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com'
      );
    default:
      throw new Error(
        `No browser RPC endpoint is configured for chain ${chainId}. The registry this backend ` +
          `serves is on a chain this build cannot read; deploy to hardhat (${hardhat.id}) or ` +
          `Sepolia (${sepolia.id}), or add the chain here and in wallet-config.ts.`,
      );
  }
}

/** The viem chain definition for a chain id. Same two chains as the wallet. */
export function viemChainFor(chainId: number): Chain {
  switch (chainId) {
    case hardhat.id:
      return hardhat;
    case sepolia.id:
      return sepolia;
    default:
      // Reached only for a chain rpcUrlForChain also rejects; calling it here
      // keeps the two functions from disagreeing about what is supported.
      rpcUrlForChain(chainId);
      throw new Error(`Unsupported chain ${chainId}`);
  }
}

/** A read-only client for the chain this deployment lives on. */
export function publicClientFor(config: PublicChainConfig): PublicClient {
  return createPublicClient({
    chain: viemChainFor(config.chainId),
    transport: http(rpcUrlForChain(config.chainId)),
  });
}
