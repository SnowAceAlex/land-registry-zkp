# Test, build và lint (E2, 09/12/2026, commit 32b61c4)

Chạy bằng `bash benchmarks/2026-12-09-ch4-evidence/run-e2.sh` từ gốc repo (Git Bash). Log đầy đủ ở các file `*.txt` cùng thư mục; mọi bước `exit=0` (`e2-summary.txt`). Thời gian chạy trong log chỉ để tham khảo, không phải số đo của thesis.

| Package | Công cụ | Kết quả | Tự bỏ qua | Phạm vi |
|---|---|---|---|---|
| `blockchain/` | Hardhat 2.28.6 + Mocha/Chai (toolbox), `circom_tester` | **184 passing**, 0 pending | 0 (artifact trusted setup có sẵn; thiếu thì các test cần proof thật tự bỏ qua, không fail) | 18 file: `test/shared/` 8 (cây Merkle, cây thưa so từng node với `buildTree`, đầu vào circuit, datetime, receipt, xác nhận tình trạng, zkpHelper, an toàn khi chạy trong trình duyệt), `test/circuits/` 4 (biên dịch bằng circom thật trong test; witness đúng và các ca bị từ chối), `test/contracts/` 4 (`RootRegistry`, thu hồi, `LandRegistryVerifier` với mock và với proof thật), `test/scripts/` 2 (đồng bộ artifact frontend, thống kê) |
| `web-app/backend/` | Jest 29.7.0 (ts-jest) | **511 passed, 49 suites** | 0 | chỉ logic thuần, không DB, không chain: mapper, bảng mã đất, vị trí lá, `receipt.json`, PDF/ZIP, ký issuer, import CSV, proof service, đợt vào sổ, thu hồi, lịch sử, serializer (kiểm đúng tập khoá), guard và phạm vi văn phòng, hàng chờ, cảnh báo, lineage, `TtlCache`. Theo thư mục: government 8, issuance 8, common 7, operations 5, history 3, proof 3, chain/import/records mỗi cái 1, còn lại 2 |
| `web-app/frontend/` | Vitest 5.0.0 (môi trường node) | **411 passed, 43 files** | 0 | logic thuần và hai test tích hợp dùng proof thật (`counter-proof`, `owner-proof`, tự bỏ qua khi thiếu artifact): máy trạng thái (`nextDraftStep`, `nextProofStage`, `nextVerificationStep`), đọc bundle và `proof.json`, kiểm người bán ở quầy, ghép witness, khả thi của proof, chuỗi issuer (so với nửa Node), xác nhận tình trạng, ánh xạ lỗi API. Không có test component hay ví: luồng đó đi qua runbook tay |

| Bước | Kết quả |
|---|---|
| `pnpm run compile` (Hardhat) | OK; Hardhat cảnh báo "Solidity 0.8.36 is not fully supported yet" (chỉ ảnh hưởng stack trace) |
| `nest build` | OK |
| `next build --webpack` | OK, "Compiled with warnings": cảnh báo `Critical dependency` của gói `web-worker` (qua `ffjavascript` ← `circomlibjs`), đã biết và vô hại; 13 route app (`/[lang]`; `/government` nhập khoá + 7 trang `government/*`; `/resident` + 3 trang `resident/*`) + `_not-found` + Proxy (middleware locale) |
| `eslint` gốc (`blockchain/`, `web-app/backend/`) | 0 lỗi, 3 cảnh báo `no-explicit-any` trong hai script bench (`blockchain/scripts/bench/treeCheck.ts`, `web-app/backend/scripts/bench-draft-breakdown.ts`) |
| `eslint` frontend (gồm luật ranh giới feature) | sạch |

Lệch so với tài liệu: `CLAUDE.md` ghi frontend **409** test (thực tế 411); `thesis/notes/writing-plan.md` §6 ghi backend 505 và frontend 401 (số 12/11). Lấy số chạy thật ở trên.
