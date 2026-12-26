# Bản triển khai trên Sepolia (E5, 09/12/2026)

Nguồn: `blockchain/deployments/sepolia.json` (địa chỉ, ngày, chainId; file **không có** số block) và `benchmarks/2026-11-12-hcmc-4.5M-final/data/phase2/sepolia-creation-txs.txt` + `sepolia-deploy-gas.txt` (tx tạo contract và block, lấy từ RPC lúc bench 12/11). Gas của từng tx là số đo, để Ch5. Không gọi lại RPC hay Etherscan trong lượt này; kiểm lại bản sống bằng `pnpm --filter blockchain run chain:smoke:sepolia` (chỉ đọc nếu không đặt `SMOKE_PUBLISH`).

Mạng Sepolia, chainId `11155111`, triển khai `2026-10-26T10:10:16.803Z` bằng `scripts/chain/deploy.ts` (`deploy:sepolia`).

| Thứ tự | Contract | Địa chỉ | Block | Tx tạo |
|---|---|---|---|---|
| 1 | `RootRegistry` | [`0x173637ec906aF093C92e86C0E11d95849Fa77eb5`](https://sepolia.etherscan.io/address/0x173637ec906aF093C92e86C0E11d95849Fa77eb5) | 11997290 | [`0x49f2b975…3b59b4`](https://sepolia.etherscan.io/tx/0x49f2b9756860298e97731bd84c2dab796dd8408e29668b1c3607516a423b59b4) |
| 2 | `Groth16VerifierOwnership` | [`0xA0FcdACC0F0c56Ba564DEB13C2979316D615ed7A`](https://sepolia.etherscan.io/address/0xA0FcdACC0F0c56Ba564DEB13C2979316D615ed7A) | 11997291 | [`0x36ac2ad7…4bb5b`](https://sepolia.etherscan.io/tx/0x36ac2ad7ecd213bc4a12d9fe687e83746fbe22d0e4ca9978f13fdeed6de4bb5b) |
| 3 | `Groth16VerifierMortgage` | [`0xd48938358BbdbD1fD91b65Fdd5f4034b9bBc9261`](https://sepolia.etherscan.io/address/0xd48938358BbdbD1fD91b65Fdd5f4034b9bBc9261) | 11997292 | [`0xf5db62a5…61efc9`](https://sepolia.etherscan.io/tx/0xf5db62a51db9baacc0a42a9a03c995b1d3f268413e353db1638cb0883161efc9) |
| 4 | `Groth16VerifierTransfer` | [`0xef7502fd73cE4B2a81BDDeE927e849B9a824fc3a`](https://sepolia.etherscan.io/address/0xef7502fd73cE4B2a81BDDeE927e849B9a824fc3a) | 11997293 | [`0x052b2259…ca44be`](https://sepolia.etherscan.io/tx/0x052b2259f66ef8be9c3b1e22deaf9e0dd7815447c8471ee5bc1642b3c4ca44be) |
| 5 | `LandRegistryVerifier` | [`0x661094990C4f1B8c14E8386BEAcC08953d01070d`](https://sepolia.etherscan.io/address/0x661094990C4f1B8c14E8386BEAcC08953d01070d) | 11997294 | [`0xf5f3edb4…064b4d`](https://sepolia.etherscan.io/tx/0xf5f3edb4dabaf6c04155e05f9a6fb878bb2d8fc97b3588305a945c7e0c064b4d) |

Sau năm contract, script gọi `registerAuthority(authority, keccak256(orgName))` (cấp `STATE_AUTHORITY_ROLE` và neo danh tính trong một giao dịch) rồi `grantRole(ATTESTER_ROLE, attester)`. File bản ghi được ghi **trước** hai giao dịch này, để địa chỉ năm contract không mất nếu bước cuối lỗi.

| Vai trò | Giá trị |
|---|---|
| deployer = admin (`DEFAULT_ADMIN_ROLE`) | `0xc128Eb26F177BB6a3b4374A715be350887ED7726` |
| state authority (`STATE_AUTHORITY_ROLE`) | `0xc128Eb26F177BB6a3b4374A715be350887ED7726` (mặc định = deployer, đủ cho PoC) |
| tên tổ chức neo (X.509 Subject O) | `So Tai nguyen va Moi truong TP.HCM` → `instituteHash` `0x1f730914c2418f93d7466bfc23ec84f2790208f8c887355a7acaa798fa0ba603` |
| attester (`ATTESTER_ROLE`) | `0x55636981fA9f7b2c357025691C9a26B066dD25c8` (bắt buộc đặt `ATTESTER_ADDRESS` ngoài mạng local) |

`README.md` gốc repo (dòng 140-152) có cùng bảng địa chỉ, khớp `sepolia.json`. Chưa thấy bằng chứng trong repo rằng source đã được verify trên Etherscan (`DEPLOYMENT.md` §2.5 mô tả bước này, tuỳ chọn).

## Chuyển quyền admin khỏi deployer (Q4, 13/12/2026)

Mục tiêu: mỗi key một vai, như dòng Elevation of privilege của `tab:stride` (Ch3). Không deploy lại, mọi địa chỉ
contract, authority và attester giữ nguyên. Admin mới: `0x1670542954d7165F5DF4D810a0ea0FE12eC3fFBe` (khoá ở
`.env` gốc repo, `ADMIN_PRIVATE_KEY`; cần sao lưu, mất khoá thì không ai cấp được vai nữa).

Lệnh (tác giả chạy ngày 13/12/2026; lần chạy của Claude bị bước kiểm quyền chặn vì `renounceRole` không hoàn tác được):

```bash
pnpm --filter blockchain run chain:handover-admin:sepolia
```

Script `blockchain/scripts/chain/handoverAdmin.ts`: `grantRole(DEFAULT_ADMIN_ROLE, ADMIN_ADDRESS)` → đọc lại
`hasRole` tại block của giao dịch đó → `renounceRole(DEFAULT_ADMIN_ROLE, deployer)` → in vai cuối cùng.

| Giao dịch | Hash | Block |
|---|---|---|
| `grantRole` | [`0x9cafbb3c…3ef4a8`](https://sepolia.etherscan.io/tx/0x9cafbb3cc5d6211410725d279bfc06c5d8c51d07a4c38aa20fd3d2a6023ef4a8) | 12326136 |
| `renounceRole` | [`0xd74ea83b…d630eb`](https://sepolia.etherscan.io/tx/0xd74ea83bcc12cb3649065548f4bf71b6627188b740029a322c32ec5b24d630eb) | 12326137 |

Output thật (13/12/2026):

```
admin            0x1670542954d7165F5DF4D810a0ea0FE12eC3fFBe: true
deployer admin   0xc128Eb26F177BB6a3b4374A715be350887ED7726: false
deployer authority: true
```

Hash đầy đủ: `grantRole` `0x9cafbb3cc5d6211410725d279bfc06c5d8c51d07a4c38aa20fd3d2a6023ef4a8`, `renounceRole` `0xd74ea83bcc12cb3649065548f4bf71b6627188b740029a322c32ec5b24d630eb`.
