# Hằng số và giá trị cấu hình (E4, 09/12/2026, commit 32b61c4)

Mỗi giá trị kèm file và dòng trong code. Đây là **tham số thiết kế và cấu hình**, không phải số đo; số đo (gas, thời gian, latency, RAM) thuộc Ch5.

| Hằng số | Giá trị | Nguồn | Ghi chú |
|---|---|---|---|
| `TREE_DEPTH` | 24 | `blockchain/shared/treeDimensions.ts:43` | đổi giá trị là một lần migration: setup lại circuit, `tree:bootstrap`, phát lại bundle |
| `MAX_PROPERTY_ID` | 2^24 − 1 = 16.777.215 | `blockchain/shared/treeDimensions.ts:66` | chỉ số lá = `propertyId` |
| `PROOF_TIMESTAMP_TOLERANCE_SECONDS` | 600n | `blockchain/shared/datetime.ts:42` | off-chain |
| `TIMESTAMP_TOLERANCE_SECONDS` | 600 | `blockchain/contracts/LandRegistryVerifier.sol:63` | on-chain, kiểm hai phía |
| `ATTESTATION_TTL_SECONDS` | 600 | `blockchain/shared/statusAttestation.ts:9`; `LandRegistryVerifier.sol:67` | contract từ chối hạn dài hơn |
| `MIN_REASON_CODE`..`MAX_REASON_CODE` | 1..5 | `blockchain/contracts/RootRegistry.sol:69-70` | 0 là "chưa đặt" |
| `DEFAULT_REVOCATION_CAP` | 591 | `web-app/backend/src/government/changeset.service.ts:44` | đọc env `REVOCATION_CAP` (dòng 46-52) |
| `REVOCATION_CAP` trên Sepolia | 989 | `DEPLOYMENT.md:189`; `.env.example:68` (để trống) | trần đo được trừ 50; trần là số đo, thuộc Ch5 |
| `ROUND_DRAFT_LOCK_KEY` | `0x4c525f524f554e44` (ASCII "LR_ROUND") | `changeset.service.ts:56` | khoá `pg_advisory_xact_lock` khi tạo nháp |
| `DRAFT_TRANSACTION_TIMEOUT_MS` | 120.000 ms | `changeset.service.ts:58` | transaction tương tác lúc tạo nháp |
| `PUBLISH_TRANSACTION_TIMEOUT_MS` | 120.000 ms | `web-app/backend/src/prisma/prisma.service.ts:40` | đặt trên client (`transactionOptions.timeout`), vì `$transaction` dạng mảng không nhận tuỳ chọn từng lần; mặc định của Prisma là 5 s |
| `WRITE_CHUNK_SIZE` | 5.000 dòng | `web-app/backend/src/tree/node-store.service.ts:32` | giới hạn 65.535 tham số mỗi câu lệnh của PostgreSQL |
| `ARCHIVE_TTL_DAYS` | 7 | `web-app/backend/src/issuance/archive.service.ts:6` | xoá zip ở lần `confirm()` hoặc lần liệt kê archive kế tiếp |
| `QUEUE_STALE_DAYS` | mặc định 2 | `web-app/backend/src/operations/operations.service.ts:18,46-50` | env tuỳ chọn |
| `ROOT_CACHE_TTL_MS` | 10.000 ms (tươi) | `web-app/backend/src/chain/chain.service.ts:50` | `TtlCache` (`common/ttl-cache.ts`): tươi → trả; cũ → trả ngay và làm mới nền; chết → chặn và đọc lại |
| `ROOT_CACHE_STALE_MS` | 60.000 ms (hết dải cũ) | `chain.service.ts:71` | `confirm()` gọi `invalidateRootCache()` trước khi đọc root |
| `THROTTLE_LIMIT` | 60 request / 60 s / IP | `web-app/backend/src/app.module.ts:62,66` | env chỉ dùng khi đo tải |
| Cỡ trang | mặc định 50, tối đa 200 | `web-app/backend/src/common/pagination.ts:14,21` | |
| `MAX_LINEAGE_NODES` | 200 | `web-app/backend/src/lineage/lineage.service.ts:9` | |
| Secret chủ sở hữu | 31 byte ngẫu nhiên (248 bit, nhỏ hơn modulus BN254) | `web-app/backend/src/issuance/issuance.service.ts:68` | sinh lúc đề nghị cấp (`issuance-request.service.ts:57`) và lúc preview ở quầy (`transfers.service.ts:87`) |
| Khoá văn phòng | 32 byte ngẫu nhiên, lưu SHA-256 | `web-app/backend/src/offices/office-key.ts` | in ra một lần |
| `Cache-Control` của `GET /api/proof/:id` | `public, max-age=60, stale-while-revalidate=600` | `web-app/backend/src/proof/proof.controller.ts:100` | ETag `"v<rootVersion>-p<propertyId>"` (`proof/proof-etag.ts:22`) |
| `MAX_TERM_YEARS` | 70 | `web-app/frontend/src/lib/term.ts:29` | trần ngưỡng năm ở UI |
| solc / `evmVersion` / optimizer | 0.8.36 / cancun / 200 runs | `blockchain/hardhat.config.ts:28-34` | `EIP712` của OZ 5.6 dùng `mcopy` |
| Cổng PostgreSQL | 5433 (host) → 5432 | `docker-compose.yml` | image `postgres:16-alpine` |
