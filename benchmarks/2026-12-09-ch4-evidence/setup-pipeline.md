# Pipeline biên dịch circuit và trusted setup (E6, cho `fig:setup-pipeline`, 09/12/2026)

Nguồn: `blockchain/scripts/circuits/{compile,setupAll,trustedSetup,syncVerifiers,syncFrontendArtifacts,sampleWitness}.ts`, `blockchain/scripts/lib/paths.ts`, `blockchain/package.json` (dòng 17-32), `blockchain/shared/zkpHelper.ts:204` (`getCircuitPaths`), `.gitignore:17-28`. Mọi đường dẫn tương đối với `blockchain/` trừ khi ghi khác.

## Các bước

| # | Lệnh | Vào | Việc | Ra |
|---|---|---|---|---|
| 1 | `circuits:compile` (`compile.ts`) | `circuits/{ownership,mortgage,transfer}.circom`; template `circuits/common/{merkleProof,leafHasher,termCheck}.circom` (không có `component main`, biên dịch kèm); `circomlib` qua `-l node_modules`, cwd `blockchain/` | `circom <c>.circom --r1cs --wasm --sym -l node_modules -o circuits/build/<c>`; in bảng ràng buộc và lũy thừa ptau tối thiểu | `circuits/build/<c>/<c>.r1cs`, `<c>_js/<c>.wasm` (bộ sinh witness), `<c>.sym` |
| 2a | `circuits:setup` (`setupAll.ts` → `trustedSetup.ts: setupCircuit`) | `<c>.r1cs` | `snarkjs.r1cs.info`; lũy thừa k nhỏ nhất với 2^k ≥ số ràng buộc + public input + output (từ 2^8) | k |
| 2b | (cùng lệnh) `ensurePtau(k)` | — | Phase 1 là lễ Powers of Tau công khai của Hermez/iden3: tải `powersOfTau28_hez_final_<k>.ptau` từ `https://storage.googleapis.com/zkevm/ptau/` **một lần**, ghi qua file `.part` rồi đổi tên (tải dở không bị coi là đã có) | `ptau/powersOfTau28_hez_final_<k>.ptau` (gitignore; trên máy hiện có `_14` và `_15`) |
| 2c | (cùng lệnh) `zKey.newZKey` | `.r1cs` + `.ptau` | mở Phase 2 riêng cho circuit | `<c>_0000.zkey` |
| 2d | (cùng lệnh) `zKey.contribute` | `<c>_0000.zkey` | **một** lần góp cục bộ, tên `phase2-<c>-local`, entropy `randomBytes(32)` bỏ đi sau đó; không phải lễ nhiều bên (giới hạn PoC) | `<c>.zkey` (khoá chứng minh cuối) |
| 2e | (cùng lệnh) `zKey.exportVerificationKey` | `<c>.zkey` | | `verification_key.json` |
| 2f | (cùng lệnh) `zKey.exportSolidityVerifier` với mẫu `node_modules/snarkjs/templates/verifier_groth16.sol.ejs` | `<c>.zkey` | contract tên mặc định `Groth16Verifier` | `Groth16Verifier<Name>.sol` (trong `circuits/build/<c>/`, Hardhat không biên dịch bản này) |
| 2g | (tự động) `syncVerifier(c)`; chạy riêng: `verifiers:sync` | `Groth16Verifier<Name>.sol` | chép và **đổi tên contract** thành `Groth16VerifierOwnership/…Mortgage/…Transfer` (ba contract cùng tên `Groth16Verifier` thì `getContractFactory` không phân biệt được), thêm header "AUTO-GENERATED … DO NOT EDIT"; báo lỗi nếu mẫu snarkjs đổi (không thấy `contract Groth16Verifier {`) | `contracts/verifiers/Groth16Verifier<Name>.sol` (gitignore) |
| 2h | (tự động) `syncFrontendArtifacts(c)`; chạy riêng: `circuits:sync-frontend` | `<c>_js/<c>.wasm`, `<c>.zkey`, `verification_key.json` | kiểm đủ cả ba nguồn **trước** khi ghi, nên lỗi giữa chừng không để lại bộ lệch | `web-app/frontend/public/circuits/<c>/{<c>.wasm,<c>.zkey,verification_key.json}` (gitignore), phục vụ tĩnh ở `/circuits/<c>/`, Web Worker tải (`web-app/frontend/src/lib/zkp.ts:55`) |
| 2i | (tự động) tự kiểm | witness mẫu (`sampleWitness.ts`) | prove qua `shared/zkpHelper.ts`, verify bằng vkey, kiểm public signal đúng thứ tự `PUBLIC_SIGNAL_ORDER` và qua `assertProofFresh` | `circuits/build/setup-metrics.json` (số đo, để Ch5) |
| 3 | `pnpm run compile` (Hardhat) | `contracts/**/*.sol` gồm ba verifier đã đồng bộ | biên dịch, sinh `typechain-types/` | artifacts + typechain |
| 4 | `deploy:localhost` / `deploy:sepolia` (`scripts/chain/deploy.ts`) | artifacts | từ chối chạy nếu thiếu `contracts/verifiers/*.sol`; deploy năm contract, `registerAuthority`, cấp `ATTESTER_ROLE` | `deployments/<network>.json` (commit) |

Ba nơi dùng kết quả setup:
- **Hardhat / chain**: `contracts/verifiers/*.sol` (bản chép, đã đổi tên).
- **Trình duyệt**: `web-app/frontend/public/circuits/<c>/` (bản chép wasm, zkey, vkey) cho prove phía client và verify off-chain ở UC-6.
- **Back end và script**: đọc **tại chỗ** `circuits/build/<c>/verification_key.json` qua `getCircuitPaths` (`proof/proof.service.ts:270`, `transfers/transfers.service.ts`), không chép.

## Vì sao đồng bộ tự động

Mỗi lần `circuits:setup` sinh entropy mới, nên `.zkey`, `verification_key.json` và các hằng trong `Groth16Verifier<Name>.sol` đều đổi. Một bản chép cũ nằm lại ở `contracts/verifiers/` hoặc `public/circuits/` tạo ra proof mà verifier on-chain từ chối (`InvalidProof`), và không có gì trong lỗi đó chỉ ra file cũ. Vì vậy mọi bản chép đều gitignore và được chính lần setup đó ghi lại; `verifiers:sync` và `circuits:sync-frontend` chỉ để chép lại khi không muốn setup lại.

## Đổi gì thì chạy lại gì

| Thay đổi | Chạy lại |
|---|---|
| Sửa một file `.circom` (không đổi độ sâu, không đổi lá) | 1 → 2 (cả hai đích tự đồng bộ) → 3 → 4 (deploy verifier mới và `LandRegistryVerifier` mới, vì contract điều phối giữ địa chỉ verifier dạng `immutable`; script deploy dựng lại cả năm contract). Receipt đã phát vẫn dùng được; proof làm bằng zkey cũ thì không. |
| Đổi `TREE_DEPTH` | như trên, **cộng** `tree:bootstrap` và phát lại mọi bundle (siblings dài đúng bằng độ sâu) |
| Chỉ mất bản chép (checkout mới, xoá `public/circuits/`) | `verifiers:sync` / `circuits:sync-frontend`, không setup lại |
| Lần đầu trên máy mới | `ptau` tải về một lần rồi dùng lại |
