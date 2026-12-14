import { Logger } from '@nestjs/common';
import { loadDeployment } from '@land-registry/blockchain/shared';
import { ethers } from 'ethers';

import { blockchainDir } from '../common/paths';
import { ChainService } from './chain.service';

/**
 * Only the synchronous deployment-identity getters are covered here. Everything
 * that talks to a node is exercised by the Phase 5/6 runbooks against a live
 * chain, like the rest of this service.
 */
describe('ChainService — deployment identity (D54)', () => {
  const originalNetwork = process.env.CHAIN_NETWORK;

  afterEach(() => {
    if (originalNetwork === undefined) delete process.env.CHAIN_NETWORK;
    else process.env.CHAIN_NETWORK = originalNetwork;
  });

  /** onModuleInit() needs an RPC endpoint; the getters only need the loaded record. */
  function withDeployment(chainId: number): ChainService {
    const service = new ChainService();
    Object.assign(service, { deployment: { chainId } });
    return service;
  }

  it('exposes the chainId recorded by the deploy script', () => {
    expect(withDeployment(31337).chainId).toBe(31337);
  });

  it('links transactions to Etherscan on Sepolia', () => {
    process.env.CHAIN_NETWORK = 'sepolia';
    expect(withDeployment(11155111).explorerTxUrlPrefix).toBe('https://sepolia.etherscan.io/tx/');
  });

  it('has no explorer on a local node', () => {
    process.env.CHAIN_NETWORK = 'localhost';
    expect(withDeployment(31337).explorerTxUrlPrefix).toBeUndefined();
  });
});

describe('ChainService — no authority key (D43)', () => {
  const originalEnv = process.env;
  // sepolia.json is the one deployment record that is committed.
  const authority = loadDeployment(blockchainDir(), 'sepolia').authority.address;

  beforeEach(() => {
    process.env = { ...originalEnv, CHAIN_NETWORK: 'sepolia', RPC_URL: 'http://127.0.0.1:1' };
    delete process.env.AUTHORITY_PRIVATE_KEY;
    delete process.env.PRIVATE_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.restoreAllMocks();
  });

  /** Boots for real except for the one RPC read, the role check. */
  async function boot(authorityRole: boolean) {
    const service = new ChainService();
    const hasAuthorityRole = jest
      .spyOn(service, 'hasAuthorityRole')
      .mockResolvedValue(authorityRole);
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    await service.onModuleInit();
    return { service, hasAuthorityRole, error };
  }

  it('starts without a key and connects both contracts through a read-only provider', async () => {
    const { service, error } = await boot(true);

    const { registry, verifier } = service as unknown as Record<string, ethers.BaseContract>;
    expect(registry.runner).toBeInstanceOf(ethers.JsonRpcProvider);
    expect(verifier.runner).toBeInstanceOf(ethers.JsonRpcProvider);
    expect(error).not.toHaveBeenCalled();
  });

  it('takes the authority from the deployment record and logs when it lacks the role', async () => {
    const { service, hasAuthorityRole, error } = await boot(false);

    expect(service.authorityAddress).toBe(ethers.getAddress(authority));
    expect(hasAuthorityRole).toHaveBeenCalledWith(ethers.getAddress(authority));
    expect(error).toHaveBeenCalledWith(expect.stringContaining('STATE_AUTHORITY_ROLE'));
  });
});

describe('ChainService — status attestation (D82)', () => {
  const proof = {
    pi_a: ['1', '2', '1'],
    pi_b: [
      ['1', '2'],
      ['3', '4'],
      ['1', '0'],
    ],
    pi_c: ['5', '6', '1'],
  };

  it('refuses an ownership proof with no attestation before asking the contract', async () => {
    const verifyOwnership = { staticCall: jest.fn() };
    const service = new ChainService();
    Object.assign(service, { verifier: { verifyOwnership } });

    await expect(
      service.verifyOnChain('ownership', proof as never, ['1', '2', '3', '4']),
    ).rejects.toMatchObject({ reason: 'InvalidAttestation' });
    expect(verifyOwnership.staticCall).not.toHaveBeenCalled();
  });

  it('staples expiresAt and the signature after the public signals', async () => {
    const verifyMortgage = { staticCall: jest.fn().mockResolvedValue(true) };
    const service = new ChainService();
    Object.assign(service, { verifier: { verifyMortgage } });

    await service.verifyOnChain('mortgage', proof as never, ['1', '2', '3', '4', '5'], {
      expiresAt: '1790000000',
      signature: '0xabc',
    });
    const args = verifyMortgage.staticCall.mock.calls[0];
    expect(args.slice(4)).toEqual([1790000000n, '0xabc']);
  });

  it('asks the registry for keccak256("ATTESTER_ROLE")', async () => {
    const hasRole = jest.fn().mockResolvedValue(true);
    const service = new ChainService();
    Object.assign(service, { registry: { hasRole } });

    await expect(
      service.hasAttesterRole('0x70997970C51812dc3A010C7d01b50e0d17dc79C8'),
    ).resolves.toBe(true);
    expect(hasRole).toHaveBeenCalledWith(
      ethers.id('ATTESTER_ROLE'),
      '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
    );
  });
});
