/**
 * scripts/chain/handoverAdmin.ts — move DEFAULT_ADMIN_ROLE off the deployer, so each key holds one role.
 *
 * deploy.ts makes the deployer the admin, and on Sepolia the deployer is also the state authority. Run this
 * once after such a deploy. It grants the role to ADMIN_ADDRESS, checks the grant landed, and only then
 * renounces it for the deployer — renouncing cannot be undone.
 *
 *   pnpm --filter blockchain run chain:handover-admin:sepolia     (reads ADMIN_ADDRESS from .env)
 */

import { ethers, network } from 'hardhat';

import { loadDeployment } from '../../shared/deployments';
import { BLOCKCHAIN_DIR } from '../lib/paths';

async function main() {
  const newAdmin = process.env.ADMIN_ADDRESS?.trim() ?? '';
  if (!ethers.isAddress(newAdmin))
    throw new Error('Set ADMIN_ADDRESS to the account that will hold DEFAULT_ADMIN_ROLE.');

  const { contracts } = loadDeployment(BLOCKCHAIN_DIR, network.name);
  const [deployer] = await ethers.getSigners();
  if (newAdmin.toLowerCase() === deployer.address.toLowerCase())
    throw new Error('ADMIN_ADDRESS is the deployer itself.');

  const registry = await ethers.getContractAt('RootRegistry', contracts.RootRegistry, deployer);
  const ADMIN = await registry.DEFAULT_ADMIN_ROLE();
  const AUTHORITY = await registry.STATE_AUTHORITY_ROLE();
  if (!(await registry.hasRole(ADMIN, deployer.address)))
    throw new Error(`${deployer.address} is not the admin.`);

  const granted = await (await registry.grantRole(ADMIN, newAdmin)).wait();
  // Read at the grant's block: a load-balanced RPC may otherwise answer from a node that has not seen it yet.
  if (!(await registry.hasRole(ADMIN, newAdmin, { blockTag: granted!.blockNumber }))) {
    throw new Error(
      `grantRole ${granted!.hash} did not give ${newAdmin} the role; nothing was renounced.`,
    );
  }
  const renounced = await (await registry.renounceRole(ADMIN, deployer.address)).wait();
  const at = { blockTag: renounced!.blockNumber };

  console.log(`network          ${network.name}`);
  console.log(`RootRegistry     ${contracts.RootRegistry}`);
  console.log(`grantRole        ${granted!.hash} (block ${granted!.blockNumber})`);
  console.log(`renounceRole     ${renounced!.hash} (block ${renounced!.blockNumber})`);
  console.log(`admin            ${newAdmin}: ${await registry.hasRole(ADMIN, newAdmin, at)}`);
  console.log(
    `deployer admin   ${deployer.address}: ${await registry.hasRole(ADMIN, deployer.address, at)}`,
  );
  console.log(`deployer authority: ${await registry.hasRole(AUTHORITY, deployer.address, at)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
