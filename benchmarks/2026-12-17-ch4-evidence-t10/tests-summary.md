# Test, build và lint (E2, 17/12/2026, commit 48621b4)

Chạy bằng `bash benchmarks/2026-12-17-ch4-evidence-t10/run-e2.sh` từ gốc repo (Git Bash), bản sao của `run-e2.sh` ngày 09/12 với một bước thêm `jest --clearCache` trước bộ test back end. Log đầy đủ ở các file `*.txt` cùng thư mục; mọi bước `exit=0` (`e2-summary.txt`). Thời gian chạy trong log chỉ để tham khảo, không phải số đo của thesis. Artifact của trusted setup có sẵn (`blockchain/circuits/build/`, `web-app/frontend/public/circuits/`), nên các test cần proof thật đã chạy, không tự bỏ qua.

| Package | Công cụ | Kết quả | Tự bỏ qua | File test |
|---|---|---|---|---|
| `blockchain/` | Hardhat 2.28.6, Mocha 10.8.2 + Chai 4.5.0 (qua `@nomicfoundation/hardhat-toolbox` 5.0.0), `circom_tester` 0.0.24 | **184 passing**, 0 pending | 0 | 18: `test/shared/` 8, `test/circuits/` 4, `test/contracts/` 4, `test/scripts/` 2 |
| `web-app/backend/` | Jest 29.7.0 (ts-jest 29.4.12) | **513 passed, 49 suites** | 0 | 49 `*.spec.ts`: issuance 8, government 8, common 7, operations 5, proof 3, history 3, tree 2, transfers 2, public-config 2, offices 2, lineage 2, land-law 2, records 1, import 1, chain 1 |
| `web-app/frontend/` | Vitest 5.0.0 (môi trường node) | **414 passed, 43 files** | 0 | 43 `*.test.ts`: `lib/` 11, `features/government/` 18, `features/resident/` 14 |

Tổng: 184 + 513 + 414 = **1.111** test tự động.

| Bước | Kết quả |
|---|---|
| `pnpm run compile` (Hardhat) | OK ("Nothing to compile"; cảnh báo quen thuộc "Solidity 0.8.36 is not fully supported yet") |
| `jest --clearCache` | OK |
| `nest build` | OK |
| `next build --webpack` | OK, "Compiled with warnings": cảnh báo `Critical dependency` của `web-worker` (qua `ffjavascript` ← `circomlibjs` ← `shared/merkleTree.ts`), đã biết và vô hại; 13 trang app (`/[lang]`; `/government` + 7 trang `government/*`; `/resident` + 3 trang `resident/*`), `_not-found`, Proxy |
| `eslint` gốc (`blockchain/`, `web-app/backend/`) | 0 lỗi, 3 cảnh báo `no-explicit-any` trong hai script bench (như 09/12) |
| `eslint` frontend (gồm luật ranh giới feature) | sạch |

Khác so với 09/12 (commit `32b61c4`): back end 511 → **513** (cùng 49 suite), front end 411 → **414** (cùng 43 file), blockchain 184 không đổi. `CLAUDE.md` ghi back end 513 (khớp) và front end 409 (lệch, thực tế 414).
