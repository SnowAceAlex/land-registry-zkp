// State of mainnet and Sepolia now, through public RPC endpoints without an API key (read-only).
const { ethers } = require('./lib');
const nets = { mainnet: ['https://ethereum-rpc.publicnode.com', 'https://eth.llamarpc.com'], sepolia: ['https://ethereum-sepolia-rpc.publicnode.com'] };
const g = (x) => Number(BigInt(x)) / 1e9;
(async () => {
  for (const [net, urls] of Object.entries(nets)) for (const url of urls) try {
    const p = new ethers.JsonRpcProvider(url, undefined, { batchMaxCount: 1, staticNetwork: ethers.Network.from(net) });
    const b = await p.send('eth_getBlockByNumber', ['latest', false]);
    const f = await p.send('eth_feeHistory', ['0x400', 'latest', [50]]);
    const base = f.baseFeePerGas.map(g).sort((a, c) => a - c), tip = f.reward.map((r) => g(r[0])).sort((a, c) => a - c);
    const q = (a, k) => a[Math.floor(k * (a.length - 1))].toFixed(4);
    console.log(JSON.stringify({ readAt: new Date().toISOString(), net, url, block: Number(b.number), blockTime: new Date(Number(b.timestamp) * 1000).toISOString(),
      glamsterdam: 'blockAccessListHash' in b, headerFieldsNew: Object.keys(b).filter((k) => /AccessList|slotNumber/i.test(k)),
      gasLimit: Number(b.gasLimit), gasUsed: Number(b.gasUsed), baseFeeGwei: g(b.baseFeePerGas).toFixed(4),
      last1024Blocks: { baseFeeP10: q(base, 0.1), baseFeeP50: q(base, 0.5), baseFeeP90: q(base, 0.9), tipP50: q(tip, 0.5) } }, null, 1));
  } catch (e) { console.log(JSON.stringify({ net, url, error: String(e.shortMessage ?? e.message).slice(0, 200) })); }
  process.exit(0);
})();
