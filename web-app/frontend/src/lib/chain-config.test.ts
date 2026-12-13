import { afterEach, describe, expect, it } from 'vitest';
import { hardhat, sepolia } from 'viem/chains';

import { pinnedChainConfig, rpcUrlForChain, viemChainFor } from './chain-config';

const originalSepoliaRpc = process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL;

afterEach(() => {
  if (originalSepoliaRpc === undefined) delete process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL;
  else process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL = originalSepoliaRpc;
});

describe('rpcUrlForChain (D58)', () => {
  it('reads a local node directly', () => {
    expect(rpcUrlForChain(hardhat.id)).toBe('http://127.0.0.1:8545');
  });

  it('prefers NEXT_PUBLIC_SEPOLIA_RPC_URL for Sepolia', () => {
    process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL = 'https://example.invalid/key';
    expect(rpcUrlForChain(sepolia.id)).toBe('https://example.invalid/key');
  });

  it('falls back to a public Sepolia endpoint when none is configured', () => {
    delete process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL;
    expect(rpcUrlForChain(sepolia.id)).toBe('https://ethereum-sepolia-rpc.publicnode.com');
  });

  it('treats an empty env var as unset rather than as an endpoint', () => {
    process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL = '';
    expect(rpcUrlForChain(sepolia.id)).toBe('https://ethereum-sepolia-rpc.publicnode.com');
  });

  // A silent fallback here would report a check against the wrong chain, which
  // is the one thing a verifier must never be shown.
  it('refuses a chain it has no endpoint for, and says what to do', () => {
    expect(() => rpcUrlForChain(1)).toThrow(/No browser RPC endpoint is configured for chain 1/);
    expect(() => rpcUrlForChain(1)).toThrow(/wallet-config\.ts/);
  });
});

describe('viemChainFor (D58)', () => {
  it('returns a chain whose id is the one asked for', () => {
    expect(viemChainFor(hardhat.id).id).toBe(hardhat.id);
    expect(viemChainFor(sepolia.id).id).toBe(sepolia.id);
  });

  it('rejects the same chains rpcUrlForChain rejects', () => {
    expect(() => viemChainFor(1)).toThrow(/No browser RPC endpoint is configured/);
  });
});

const LOCAL = {
  network: 'localhost',
  chainId: hardhat.id,
  contracts: {
    RootRegistry: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
    LandRegistryVerifier: '0xa513E6E4b8f2a923D98304ec87F64353C4D5C853',
  },
} as const;

describe('pinnedChainConfig (D93)', () => {
  it('reads the config next.config.ts pinned', () => {
    expect(pinnedChainConfig(JSON.stringify(LOCAL))).toEqual(LOCAL);
  });

  it('says how to fix a build made without a deployment file', () => {
    expect(() => pinnedChainConfig('')).toThrow(/blockchain\/deployments.*rebuild/);
    expect(() => pinnedChainConfig(undefined)).toThrow(/no chain config/);
  });

  it('refuses a config without a valid chain id or both addresses', () => {
    const bad = [
      { ...LOCAL, chainId: '31337' },
      { ...LOCAL, contracts: { RootRegistry: LOCAL.contracts.RootRegistry } },
      { ...LOCAL, contracts: { ...LOCAL.contracts, LandRegistryVerifier: '0x1234' } },
    ];
    for (const config of bad) {
      expect(() => pinnedChainConfig(JSON.stringify(config))).toThrow(/malformed/);
    }
  });

  // The RPC endpoint comes from the chain id in this module, never from the
  // pinned config: the backend's own URL may carry a provider key.
  it('carries no RPC endpoint', () => {
    expect(JSON.stringify(pinnedChainConfig(JSON.stringify(LOCAL)))).not.toMatch(/https?:\/\//);
    expect(rpcUrlForChain(LOCAL.chainId)).toBe('http://127.0.0.1:8545');
  });
});
