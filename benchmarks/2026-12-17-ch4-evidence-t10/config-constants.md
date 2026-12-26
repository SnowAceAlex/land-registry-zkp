# Hằng số và giá trị cấu hình (E4, 17/12/2026, commit 48621b4)

Thu thập lại từ code tại HEAD `48621b4` (branch `bench/thesis-evidence`), đối chiếu từng dòng với bản 09/12 (commit `32b61c4`, `benchmarks/2026-12-09-ch4-evidence/config-constants.md`). Giữa hai commit có PR #20 (cổng người dân ghim chain id, địa chỉ hợp đồng và root CA lúc build, D93) và PR #21 (back end chạy không cần khoá authority, chỉ đọc chain, D43).

Đây là **tham số thiết kế và cấu hình**, không phải số đo. Số đo (gas, thời gian, latency, RAM, trần thu hồi đo được) thuộc Ch5; chỗ nào comment trong code trích một số đo thì ghi rõ "số đo, thuộc Ch5".

Loại: **TK** = tham số thiết kế (cố định trong code); **ENV** = cấu hình qua biến môi trường, có giá trị mặc định.

## 1. Hằng số

| Hằng số | Giá trị | Nguồn (file:line) | Loại | Ghi chú |
|---|---|---|---|---|
| `TREE_DEPTH` | 24 | `blockchain/shared/treeDimensions.ts:43` | TK | đổi giá trị là một lần migration: setup lại circuit, `tree:bootstrap`, phát lại bundle |
| `RETIRED_TREE_DEPTHS` | `[20]` | `blockchain/shared/treeDimensions.ts:57` | TK | độ sâu cũ, chỉ để báo "xin bản mới" thay vì "file hỏng" khi gặp bundle cũ; chỉ thêm, không xoá (dòng 54-55) |
| `MAX_PROPERTY_ID` | 2^24 − 1 = 16.777.215 | `blockchain/shared/treeDimensions.ts:66` | TK | tính từ `TREE_DEPTH`; chỉ số lá = `propertyId` (D41) |
| `PROOF_TIMESTAMP_TOLERANCE_SECONDS` | 600n | `blockchain/shared/datetime.ts:42` | TK | kiểm off-chain (`assertTimestampFresh`, dòng 68, 78) |
| `TIMESTAMP_TOLERANCE_SECONDS` | 600 | `blockchain/contracts/LandRegistryVerifier.sol:63` | TK | kiểm on-chain, lệch hai phía so với `block.timestamp` (dòng 230) |
| `ATTESTATION_TTL_SECONDS` | 600 | `blockchain/shared/statusAttestation.ts:9`; `blockchain/contracts/LandRegistryVerifier.sol:67` | TK | contract từ chối hạn dài hơn `block.timestamp + 600` (`LandRegistryVerifier.sol:266`) |
| EIP-712 domain của attestation | name `LandRegistryVerifier`, version `1` | `blockchain/shared/statusAttestation.ts:44-45` | TK | struct `StatusAttestation(propertyId, ownerCommitment, merkleRoot, expiresAt)`, dòng 15-18 |
| `ATTESTER_ROLE_NAME` | `ATTESTER_ROLE` | `blockchain/shared/statusAttestation.ts:11`; `RootRegistry.sol:33` | TK | role thứ hai cạnh `STATE_AUTHORITY_ROLE` (`RootRegistry.sol:29`) |
| `MIN_REASON_CODE`..`MAX_REASON_CODE` | 1..5 | `blockchain/contracts/RootRegistry.sol:69-70` | TK | kiểm ở dòng 168 (`InvalidReasonCode`); 0 là "chưa đặt"; bản sao ở frontend `web-app/frontend/src/lib/revocation-reason.ts:14-15` |
| `DEFAULT_REVOCATION_CAP` | 591 | `web-app/backend/src/government/changeset.service.ts:44` | TK (mặc định của ENV) | `revocationCap()` (dòng 47-53) đọc env `REVOCATION_CAP`, chỉ nhận số nguyên dương (`/^\d+$/`, safe integer, > 0), sai thì về 591. Comment dòng 41-42 nhắc "ceiling 641 on Hardhat": số đo, thuộc Ch5 |
| `REVOCATION_CAP` trên Sepolia | 989 | `DEPLOYMENT.md:189`; `.env.example:66-68` (để trống) | ENV | trần đo được trừ 50. Trần 1.039 (`DEPLOYMENT.md:189`) và chú thích "measured 2026-10-26" (`.env.example:67`) là số đo, thuộc Ch5 |
| `ROUND_DRAFT_LOCK_KEY` | `0x4c525f524f554e44` (ASCII "LR_ROUND") | `web-app/backend/src/government/changeset.service.ts:56` | TK | khoá `pg_advisory_xact_lock` khi tạo nháp (dòng 57) |
| `DRAFT_TRANSACTION_TIMEOUT_MS` | 120.000 ms | `web-app/backend/src/government/changeset.service.ts:58` | TK | transaction tương tác lúc tạo nháp |
| `PUBLISH_TRANSACTION_TIMEOUT_MS` | 120.000 ms | `web-app/backend/src/prisma/prisma.service.ts:40` (dùng ở dòng 51) | TK | đặt trên client (`transactionOptions.timeout`), vì `$transaction` dạng mảng không nhận tuỳ chọn từng lần; mặc định Prisma 5 s. Comment dòng 31-33 ("~3,000 transfers … just over 5s"): số đo, thuộc Ch5 |
| `WRITE_CHUNK_SIZE` | 5.000 dòng | `web-app/backend/src/tree/node-store.service.ts:32` | TK | giới hạn 65.535 tham số mỗi câu lệnh của PostgreSQL; 5.000 dòng × 3 tham số = 15.000 (dòng 24-30) |
| `ARCHIVE_TTL_DAYS` | 7 | `web-app/backend/src/issuance/archive.service.ts:6` | TK | dùng ở `changeset.service.ts:544`; zip bị xoá ở lần `confirm()` hoặc lần liệt kê archive kế tiếp |
| `ARCHIVE_WARNING_DAYS` | 2 | `web-app/backend/src/operations/operations.service.ts:17` | TK | archive còn ≤ 2 ngày là hết hạn thì bật cảnh báo (dòng 311) |
| `QUEUE_STALE_DAYS` | mặc định 2 | `web-app/backend/src/operations/operations.service.ts:18,46-51` | ENV | hằng `DEFAULT_STALE_DAYS`; `staleDays()` cùng quy tắc số nguyên dương như `REVOCATION_CAP`; dùng ở dòng 252 |
| `ROOT_CACHE_TTL_MS` | 10.000 ms (tươi) | `web-app/backend/src/chain/chain.service.ts:50` | TK | `TtlCache` (`common/ttl-cache.ts`), khởi tạo ở dòng 98-100: tươi → trả; cũ → trả ngay và làm mới nền; chết → chặn và đọc lại |
| `ROOT_CACHE_STALE_MS` | 60.000 ms (hết dải cũ) | `web-app/backend/src/chain/chain.service.ts:71` | TK | `confirm()` gọi `invalidateRootCache()` trước khi đọc root. Comment dòng 55-58 (p50 2.883 ms, p99 1.003 ms, tệ nhất 17.476 ms): số đo, thuộc Ch5 |
| `THROTTLE_LIMIT` | 60 request / 60 s / IP | `web-app/backend/src/app.module.ts:62,66` | ENV | `ttl: 60_000` ở dòng 66; env chỉ dùng khi đo tải (comment dòng 57-61) |
| Cỡ trang | mặc định 50, tối đa 200 | `web-app/backend/src/common/pagination.ts:14,21` | TK | áp ở dòng 37; trang cấp giấy của frontend cũng lấy 50 (`web-app/frontend/src/features/government/issuance/api.ts:12`) |
| `MAX_LINEAGE_NODES` | 200 | `web-app/backend/src/lineage/lineage.service.ts:9` | TK | chặn ở dòng 107 |
| Secret chủ sở hữu | 31 byte ngẫu nhiên (248 bit, nhỏ hơn modulus BN254) | `web-app/backend/src/issuance/issuance.service.ts:67-68` | TK | `generateOwnerSecret()`; gọi lúc đề nghị cấp (`issuance-request.service.ts:57`) và lúc preview ở quầy (`transfers.service.ts:87`) |
| Khoá văn phòng | 32 byte ngẫu nhiên (64 ký tự hex), lưu SHA-256 hex | `web-app/backend/src/offices/office-key.ts:3-5,7-9` | TK | in ra một lần; DB chỉ giữ hash |
| Header khoá API | `x-gov-api-key` | `web-app/backend/src/common/api-key.guard.ts:6`; `web-app/frontend/src/lib/api-client.ts:25` | TK | khoá env `GOV_API_KEY` là văn phòng `HQ` (`common/actor.ts:16`), so sánh hằng thời gian (`actor-resolver.ts:14`) |
| Số chi nhánh / đơn vị xã | 38 / 168 | `web-app/backend/src/offices/land-office-catalog.ts:3-4` | TK | `EXPECTED_BRANCH_COUNT`, `EXPECTED_UNIT_COUNT`: bảng CN01…CN38 phải phủ đủ 168 xã, phường, đặc khu |
| Thời hạn sử dụng đất khi nhập CSV | 50 năm (hộ gia đình nông nghiệp; dự án), 70 năm (dự án dài hạn), sai lệch cho phép 366 ngày | `web-app/backend/src/import/import.service.ts:38-44` | TK | quy tắc pháp lý ở lớp nhập liệu (D35) |
| `Cache-Control` của `GET /api/proof/:id` | `public, max-age=60, stale-while-revalidate=600` | `web-app/backend/src/proof/proof.controller.ts:100` | TK | ETag đặt ở dòng 96; body lệch chain (không có ETag) thì `no-store` (dòng 92) |
| ETag của `GET /api/proof/:id` | `"v<rootVersion>-p<propertyId>"` | `web-app/backend/src/proof/proof-etag.ts:22-23` | TK | dấu `v`/`p` chống va chạm (1,'23') với (12,'3') |
| `Cache-Control` của `GET /api/proof/:id/attestation` | `no-store` | `web-app/backend/src/proof/proof.controller.ts:130` | TK | phụ thuộc trạng thái thủ tục, không phụ thuộc root |
| `MAX_TERM_YEARS` | 70 | `web-app/frontend/src/lib/term.ts:29` | TK | trần ngưỡng năm ở UI (Điều 172 Luật Đất đai 2024, comment dòng 20-27) |
| RPC trình duyệt theo chain id | hardhat 31337 → `http://127.0.0.1:8545`; Sepolia → `NEXT_PUBLIC_SEPOLIA_RPC_URL` hoặc `https://ethereum-sepolia-rpc.publicnode.com` | `web-app/frontend/src/lib/chain-config.ts:72-87` | TK + ENV | RPC cố ý **không** ghim vào bundle (dòng 10-14); chain khác thì ném lỗi |
| solc / `evmVersion` / optimizer | 0.8.36 / cancun / bật, 200 runs | `blockchain/hardhat.config.ts:28-35` | TK | `EIP712` của OZ 5.6 dùng `mcopy` (dòng 30) |
| Sepolia chainId (Hardhat) | 11155111 | `blockchain/hardhat.config.ts:46` | TK | `accounts` chỉ có `PRIVATE_KEY` trên mạng này (dòng 45) |
| Mocha timeout | 300.000 ms | `blockchain/hardhat.config.ts:76` | TK | test circuit biên dịch circom trong test |
| PostgreSQL | image `postgres:16-alpine`; cổng host 5433 → 5432; DB `land_registry`, user/pass `postgres` | `docker-compose.yml:5,9-11,15` | TK | 5433 để tránh đụng PostgreSQL cục bộ ở 5432 (dòng 13-14) |

## 2. Biến môi trường theo package

### 2.1 Back end (`web-app/backend`)

`main.ts:7-8` nạp `.env` ở thư mục chạy rồi `web-app/backend/.env`.

| Biến | Mặc định | Đọc ở | Tác dụng |
|---|---|---|---|
| `DATABASE_URL` | không có, thiếu thì ném lỗi khi khởi động | `src/prisma/prisma.service.ts:45-48`; `prisma.config.ts:16` | chuỗi kết nối PostgreSQL; `.env.example:42` gợi ý `postgresql://postgres:postgres@localhost:5433/land_registry?schema=public` |
| `CHAIN_NETWORK` | `localhost` | `src/chain/chain.service.ts:103,151`; `src/proof/attestation.service.ts:40` | chọn `blockchain/deployments/<network>.json` (địa chỉ hợp đồng, authority); quyết định có dùng khoá attester mặc định hay không |
| `RPC_URL` | `http://127.0.0.1:8545` (khi không phải Sepolia) | `blockchain/shared/deployments.ts:75-86` (`resolveRpcUrl`, gọi từ `chain.service.ts:106`) | `RPC_URL` thắng mọi thứ, để trỏ cả stack sang fork |
| `SEPOLIA_RPC_URL` | không có; `CHAIN_NETWORK=sepolia` mà thiếu cả hai thì ném lỗi | `blockchain/shared/deployments.ts:79-82` | RPC Sepolia |
| `ROOT_REGISTRY_ADDRESS` | địa chỉ trong deployment record | `src/chain/chain.service.ts:110,135` | ghi đè địa chỉ `RootRegistry`; không có trong `.env.example` |
| `LAND_REGISTRY_VERIFIER_ADDRESS` | địa chỉ trong deployment record | `src/chain/chain.service.ts:114,146` | ghi đè địa chỉ `LandRegistryVerifier`; không có trong `.env.example` |
| `ATTESTER_PRIVATE_KEY` | Hardhat #1 (`0x59c6…690d`, `attestation.service.ts:17-18`) **chỉ khi** `CHAIN_NETWORK` là `localhost` hoặc `hardhat`; mạng khác thiếu thì ném lỗi khi khởi động | `src/proof/attestation.service.ts:41-49` | khoá duy nhất back end giữ (D82): ký EIP-712 `StatusAttestation`; không publish được root. Khởi động xong kiểm `ATTESTER_ROLE`, thiếu thì log lỗi (dòng 53-57) |
| `GOV_API_KEY` | không có (không đặt thì chỉ khoá chi nhánh trong `OfficeCredential` dùng được) | `src/common/api-key.guard.ts:42` → `actor-resolver.ts:14` | khoá của văn phòng trung tâm `HQ`; `.env.example:64` gợi ý `dev-gov-key-change-me` |
| `REVOCATION_CAP` | 591 | `src/government/changeset.service.ts:47-53` | số thu hồi tối đa mỗi vòng; Sepolia đặt 989 |
| `QUEUE_STALE_DAYS` | 2 | `src/operations/operations.service.ts:47-51` | tuổi mục hàng chờ bị đánh dấu quá hạn |
| `THROTTLE_LIMIT` | 60 | `src/app.module.ts:62` | request/phút/IP của bucket chung; chỉ nâng khi đo tải |
| `ISSUER_KEY_PATH` / `ISSUER_CERT_PATH` | `web-app/backend/certs/issuer.key.pem` / `issuer.cert.pem` | `src/issuance/issuer.service.ts:43-45` | danh tính X.509 của cơ quan cấp (D30) |
| `TRUSTED_ROOT_CA_PATH` | `<repo>/pki/root-ca.cert.pem` | `blockchain/shared/issuerIdentity.ts:98,104` (gọi từ `issuer.service.ts:99`) | root CA ghim (D78) |
| `FRONTEND_URL` | `http://localhost:3000` | `src/main.ts:27` | CORS origin |
| `PORT` | 3001 | `src/main.ts:38` | cổng HTTP |
| `ENABLE_SWAGGER` / `NODE_ENV` | Swagger bật khi `NODE_ENV !== 'production'` | `src/swagger.ts:15` | `ENABLE_SWAGGER=1` bật Swagger cả ở production |

**Khoá authority sau PR #21.** Grep `PRIVATE_KEY` và `AUTHORITY_` trong `web-app/backend/src` (trừ spec) chỉ còn `ATTESTER_PRIVATE_KEY`. Back end **không đọc** `AUTHORITY_PRIVATE_KEY` hay `PRIVATE_KEY` nữa. `ChainService` nối cả hai hợp đồng qua `ethers.JsonRpcProvider`, không có `Wallet` (`chain.service.ts:107-116`). Địa chỉ authority lấy từ `deployment.authority.address` (dòng 130-132), dùng cho kiểm tra `STATE_AUTHORITY_ROLE` lúc khởi động (dòng 123). Test `chain.service.spec.ts` ("no authority key (D43)") xoá hai biến đó rồi khởi động service.

### 2.2 Front end (`web-app/frontend`)

| Biến | Mặc định | Đọc ở | Tác dụng |
|---|---|---|---|
| `CHAIN_NETWORK` | `localhost` | `next.config.ts:46` (lúc build) | chọn `blockchain/deployments/<network>.json`; chỉ `network`, `chainId` và hai địa chỉ được ghim vào bundle thành `PINNED_CHAIN_CONFIG` (dòng 52-59, 70). Thiếu file → chuỗi rỗng → `pinnedChainConfig()` ném lỗi, trang người dân báo chain không đọc được (`src/lib/chain-config.ts:43-62`). Đổi deployment phải build lại |
| `TRUSTED_ROOT_CA_PATH` | `<repo>/pki/root-ca.cert.pem` | `next.config.ts:27-35` (lúc build) | root CA ghim thành `TRUSTED_ROOT_CA_PEM` (dòng 69), đọc ở `src/features/resident/verify/lib/trusted-root.ts:17`; thiếu file → link 1 `not-verifiable` |
| `PINNED_CHAIN_CONFIG`, `TRUSTED_ROOT_CA_PEM` | do `next.config.ts` sinh ra | `src/lib/chain-config.ts:44`; `trusted-root.ts:17` | không đặt tay |
| `NEXT_PUBLIC_BACKEND_URL` | `http://localhost:3001` | `src/lib/api-client.ts:17` | địa chỉ API; không có trong `.env.example` |
| `NEXT_PUBLIC_SEPOLIA_RPC_URL` | cổng người dân: `https://ethereum-sepolia-rpc.publicnode.com`; ví: transport mặc định của wagmi | `src/lib/chain-config.ts:78`; `src/features/government/wallet/wallet-config.ts:37` | RPC Sepolia cho trình duyệt; không có trong `.env.example` |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | `''` (chỉ cảnh báo) | `src/features/government/wallet/wallet-config.ts:25-29` | WalletConnect cho RainbowKit |
| `NEXT_PUBLIC_CONTRACT_ADDRESS` | | không ai đọc | `.env.example:87` ghi rõ "Unused": cổng cán bộ lấy địa chỉ từ `/api/government/status` (D54) |

### 2.3 Blockchain (`blockchain/`)

`hardhat.config.ts:15` nạp `.env` ở gốc repo.

| Biến | Mặc định | Đọc ở | Tác dụng |
|---|---|---|---|
| `SEPOLIA_RPC_URL` | `''` | `hardhat.config.ts:17` | URL mạng `sepolia` |
| `PRIVATE_KEY` | `''` | `hardhat.config.ts:18,45` | khoá deployer, chỉ cho Sepolia; mạng local để trống (`.env.example:14-16`) |
| `ETHERSCAN_API_KEY` | `''` | `hardhat.config.ts:19` | `hardhat verify` |
| `AUTHORITY_ADDRESS` | địa chỉ deployer | `scripts/chain/deploy.ts:51` | tài khoản được cấp `STATE_AUTHORITY_ROLE`; kiểm hợp lệ trước khi deploy (dòng 60-65) |
| `AUTHORITY_ORG_NAME` | `So Tai nguyen va Moi truong TP.HCM` (`deploy.ts:35`) | `scripts/chain/deploy.ts:52` | tên tổ chức X.509, keccak256 thành `instituteHash` neo on-chain (D30) |
| `ATTESTER_ADDRESS` | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` (Hardhat #1) **chỉ trên** `hardhat`/`localhost` (`deploy.ts:38-39`); mạng khác bắt buộc | `scripts/chain/deploy.ts:54-56,67-72` | tài khoản được cấp `ATTESTER_ROLE`, phải khớp `ATTESTER_PRIVATE_KEY` của back end |
| `AUTHORITY_PRIVATE_KEY` | rơi về `PRIVATE_KEY` | `scripts/tools/transferSmoke.ts:288` | chỉ script `transfer:smoke` (đóng vai ví cán bộ); `.env.example:25-28` dặn không đặt trong `web-app/backend/.env` |
| `ADMIN_ADDRESS` | không có | `scripts/chain/handoverAdmin.ts:17` | `chain:handover-admin:sepolia`: chuyển `DEFAULT_ADMIN_ROLE`, deployer từ bỏ (không hoàn tác) |
| `API_BASE` | `http://localhost:3001/api` | `scripts/lib/http.ts:11,19` | địa chỉ back end cho các script |
| `NEW_ROOT`, `REVOCATIONS`, `REVOCATIONS_FILE` | không có | `scripts/tools/signRoot.ts:33,43-45` | `sign:root`, đóng vai Metamask |
| `CAP` | không có | `scripts/chain/revocationCeiling.ts:50-53` | kiểm một cap cụ thể bằng `estimateGas` |

Các script bench (`web-app/backend/scripts/bench-*.ts`: `COUNT`, `TRANSFERS`, `REVOCATIONS`, `DAYS`…) là tham số thí nghiệm của Ch5, không phải cấu hình hệ thống.

## 3. Khác so với bản 09/12

**Giá trị: không hằng số nào trong bản 09/12 đổi giá trị.** Mọi dòng của bản cũ đã kiểm lại; chênh lệch như sau.

Dòng đổi hoặc nguồn ghi chính xác hơn:
- `PUBLISH_TRANSACTION_TIMEOUT_MS`: vẫn `prisma.service.ts:40`, thêm chỗ dùng dòng 51.
- solc/evmVersion/optimizer: bản cũ ghi `hardhat.config.ts:28-34`; khối `optimizer` đóng ở dòng 35, nay ghi `28-35`.
- Secret chủ sở hữu: bản cũ ghi `issuance.service.ts:68`; nay ghi cả khai báo hàm, `67-68`.
- Khoá văn phòng: bản cũ không có dòng; nay `office-key.ts:3-5,7-9`.
- ETag: bản cũ `proof-etag.ts:22`; nay `22-23` (hàm ở 22, chuỗi ở 23).
- `QUEUE_STALE_DAYS`: bản cũ `46-50`; hàm kết thúc ở dòng 51, nay `46-51`.
- Cổng PostgreSQL: bản cũ không có dòng; nay `docker-compose.yml:5,9-11,15`.
- Các dòng còn lại (`TREE_DEPTH` 43, `MAX_PROPERTY_ID` 66, `datetime.ts:42`, `LandRegistryVerifier.sol:63,67`, `statusAttestation.ts:9`, `RootRegistry.sol:69-70`, `changeset.service.ts:44,46-52,56,58`, `DEPLOYMENT.md:189`, `.env.example:68`, `node-store.service.ts:32`, `archive.service.ts:6`, `chain.service.ts:50,71`, `app.module.ts:62,66`, `pagination.ts:14,21`, `lineage.service.ts:9`, `issuance-request.service.ts:57`, `transfers.service.ts:87`, `proof.controller.ts:100`, `term.ts:29`) **giữ nguyên**.

Thay đổi do PR #21 (back end chỉ đọc chain):
- `chain.service.ts` bỏ `private signer: ethers.Wallet` và nhánh đọc `AUTHORITY_PRIVATE_KEY ?? PRIVATE_KEY`, nhánh từng ném lỗi khi thiếu khoá. Hai hợp đồng nay nối qua provider (dòng 107-116). `authorityAddress` lấy từ deployment record (dòng 130-132), không lấy từ khoá nữa.
- `.env.example`: `AUTHORITY_PRIVATE_KEY` chuyển từ mục Backend sang mục Blockchain (dòng 25-28), kèm lời dặn back end không bao giờ đọc nó; chỉ `transfer:smoke` dùng.
- Biến bị bỏ khỏi back end: `AUTHORITY_PRIVATE_KEY`, `PRIVATE_KEY`.
- Script mới `blockchain/scripts/chain/handoverAdmin.ts` đọc `ADMIN_ADDRESS`; `DEPLOYMENT.md` thêm bước chuyển admin.

Thay đổi do PR #20 (ghim cấu hình chain lúc build, D93):
- `next.config.ts` thêm `readPinnedChainConfig()` (dòng 45-60), đọc `CHAIN_NETWORK` (mặc định `localhost`) và sinh `PINNED_CHAIN_CONFIG` (dòng 70). Root CA vẫn ghim như trước (`TRUSTED_ROOT_CA_PEM`, dòng 69).
- `src/lib/chain-config.ts`: `fetchPublicChainConfig()` (gọi `GET /api/public/config`) thay bằng `pinnedChainConfig()` (dòng 43-62). RPC vẫn chọn theo chain id, không ghim.
- `.env.example` thêm `CHAIN_NETWORK=localhost` ở mục Frontend (dòng 90-92). `NEXT_PUBLIC_CONTRACT_ADDRESS` ghi là "Unused" (dòng 87).

Bổ sung (đã có trong code ở `32b61c4`, bản cũ chưa ghi): `RETIRED_TREE_DEPTHS`, EIP-712 domain, `ATTESTER_ROLE_NAME`, `ARCHIVE_WARNING_DAYS`, header `x-gov-api-key` và mã `HQ`, `EXPECTED_BRANCH_COUNT`/`EXPECTED_UNIT_COUNT`, các hằng thời hạn ở `import.service.ts`, `no-store` của route attestation, RPC trình duyệt theo chain id, chainId Sepolia và mocha timeout trong `hardhat.config.ts`, và toàn bộ bảng biến môi trường ở mục 2.

Điểm lạ phát hiện khi kiểm:
- Back end **vẫn phục vụ** `GET /api/public/config` (`src/public-config/public-config.controller.ts:39`, đăng ký ở `app.module.ts:78`). Comment `app.module.ts:49-53` vẫn mô tả nó là nguồn chain id cho cổng người dân, nhưng frontend không còn gọi route này (grep `public/config` trong `web-app/frontend/src` chỉ còn một comment ở `chain-config.ts:5`).
- `hardhat.config.ts:75` còn comment "transfer builds two 20-level Merkle paths", trong khi `TREE_DEPTH` là 24.
- `ROOT_REGISTRY_ADDRESS`, `LAND_REGISTRY_VERIFIER_ADDRESS`, `NEXT_PUBLIC_BACKEND_URL`, `NEXT_PUBLIC_SEPOLIA_RPC_URL`, `FRONTEND_URL`, `PORT`, `TRUSTED_ROOT_CA_PATH` được code đọc nhưng không có trong `.env.example`.
