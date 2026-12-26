# Kiểm kê API back end (E3, 09/12/2026, commit 32b61c4)

Lấy từ code, không từ `openapi.json` (đã cũ): `grep -nE "@Controller|@(Get|Post|Put|Delete|Patch)\(|@UseGuards|@CentralOnly|@SkipThrottle|@HttpCode" web-app/backend/src/**/*.controller.ts`.
Tiền tố toàn cục `/api` (`main.ts`, `setGlobalPrefix('api')`), OpenAPI ở `/api/docs` và `/api/docs-json`.

**7 controller, 40 route** (3 route ghi của `records` cố ý trả 501). Guard:
- **Công khai**: không guard.
- **Văn phòng**: `ApiKeyGuard` đọc header `x-gov-api-key`, đổi thành `Actor` (`common/actor-resolver.ts`): khoá trong env `GOV_API_KEY` là `HQ` (phạm vi `CENTRAL`, so sánh hằng thời gian); khoá khác tra theo SHA-256 trong `OfficeCredential` (`offices/office-key.ts`: khoá 32 byte ngẫu nhiên, chỉ lưu hash). Sai hoặc thiếu khoá → 401.
- **Chỉ trung tâm**: thêm `@CentralOnly()` → 403 `{reason: 'CentralScopeRequired'}`.
- **Phạm vi địa bàn**: `assertCanActOn` (`common/office-scope.ts`) → 403 `{reason: 'OutsideOfficeArea'}` khi chi nhánh đụng thửa ngoài địa bàn; áp ở submit/approve/reject chuyển nhượng, tạo thu hồi, rút mục thu hồi khỏi hàng chờ, tải archive của chi nhánh khác.

**Rate limit** (`app.module.ts:62-66`): `ThrottlerModule.forRoot([{ ttl: 60_000, limit: THROTTLE_LIMIT }])`, `THROTTLE_LIMIT` mặc định 60, `ThrottlerGuard` là `APP_GUARD` toàn cục → 60 request mỗi phút mỗi IP. **Miễn**: `GovernmentController` và `OperationsController` (`@SkipThrottle()`). **Vẫn bị giới hạn**: records, history, proof, public-config **và `TransfersController`** (route quầy, có guard nhưng không miễn). `THROTTLE_LIMIT` chỉ để đo tải, comment ghi rõ không đặt khi triển khai thật.

## 1. Công khai (không guard; 60/phút/IP)

| Method | Route | Việc | Mã chính |
|---|---|---|---|
| GET | `/api/records` | danh sách thửa, chỉ 5 trường công khai (`propertyId`, `ownerCommitment`, `status`, `leaf`, `rootVersion`); trang 50, tối đa 200 | 200 |
| GET | `/api/records/:propertyId` | một thửa, cùng 5 trường | 404 |
| POST, PUT, DELETE | `/api/records`, `/api/records/:propertyId` | ghi trực tiếp bị chặn: sửa bản ghi đổi lá, phải qua luồng văn phòng | 501 |
| GET | `/api/records/:propertyId/history` | sự kiện của thửa (thu hồi chỉ có `reasonCode` + `detailHash`) | 404 |
| GET | `/api/records/:propertyId/lineage` | tổ tiên và hậu duệ qua các lần cấp lại, tối đa 200 nút | 404 |
| GET | `/api/proof/:propertyId` | Merkle path hiện hành; `ETag: "v<rootVersion>-p<propertyId>"` tính **sau** khi kiểm thửa; `If-None-Match` khớp → 304; `Cache-Control: public, max-age=60, stale-while-revalidate=600`; path lệch root đã lưu → không ETag, `no-store` | 304, 400 (chưa cấp), 404, 410 (đã thu hồi), 503 (bảng node lệch) |
| GET | `/api/proof/:propertyId/attestation` | xác nhận tình trạng EIP-712, hạn 600 s, `Cache-Control: no-store` | 409 `ProcedureOpen`, 410, 404 |
| POST | `/api/proof/verify` | kiểm proof như contract: `StaleTimestamp` → `InvalidProof` → `RootMismatch` → `AttestationExpired` → `InvalidAttestation`; `onChain: true` hỏi thêm contract; `@HttpCode(200)` | 200 `{valid:true}`, 422 `{valid:false, reason}`, 400 (sai số public signal), 503 (thiếu vkey) |
| GET | `/api/public/config` | chain id và địa chỉ contract cho portal resident (không RPC URL, không địa chỉ authority, không root) | 200 |

## 2. Văn phòng: chi nhánh và trung tâm (`ApiKeyGuard`)

`TransfersController` (guard từng method, **có** rate limit):

| Method | Route | Việc | Mã chính |
|---|---|---|---|
| POST | `/api/transfers/preview` | sinh secret người mua (31 byte ngẫu nhiên), tính commitment mới, path cũ và path trong cây chiếu, root dự kiến; không lưu gì | 400 (chưa cấp), 403 `OutsideOfficeArea`, 404, 410 |
| POST | `/api/transfers` | nộp yêu cầu: kiểm public signal khớp yêu cầu, secret mở đúng commitment, proof hợp lệ off-chain, root cũ còn là `latestRoot`; lưu secret cùng lần insert | 400 (secret, signal), 403, 404, 409 (đã có chuyển nhượng mở hoặc thu hồi chờ), 410, 422 (proof hỏng, root cũ) |
| GET | `/api/transfers` | danh sách (serializer liệt kê trường) | 200 |
| POST | `/api/transfers/:id/approve` | kiểm độ mới rồi gọi `verifyTransfer` trên chain; `PENDING → APPROVED`, không công bố | 403, 409, 422 `{reason}` (`RootMismatch` thì tự từ chối yêu cầu) |
| POST | `/api/transfers/:id/reject` | từ chối, xoá secret người mua | 403, 409 |

`GovernmentController` (`/api/government/*`, guard cả class, **miễn** rate limit):

| Method | Route | Việc | Mã chính |
|---|---|---|---|
| GET | `me` | `Actor` của khoá đang dùng | 401 |
| GET | `status` | trạng thái registry, `chainId`, địa chỉ contract | 503 (mất RPC) |
| GET | `properties` | danh sách thửa, lọc `?status=` | 200 |
| GET | `properties/:propertyId` | đủ 8 trường mô tả của giấy (tầng có guard) | 404 |
| GET | `drafts/open` | nháp đợt đang mở, cùng dạng với lúc tạo (để ký tiếp hoặc confirm) | 200 |
| POST | `revocations` | đề nghị thu hồi, `reasonCode` 1–5, `detailHash = keccak256(detailText)` | 403 `OutsideOfficeArea`, 409 (không ISSUED, đã có thu hồi chờ, có chuyển nhượng mở) |
| GET | `pending-changes` | các mục chờ đợt tới | 200 |
| GET | `changesets` | danh sách đợt | 200 |
| GET | `changesets/:id/archives` | archive theo chi nhánh của một đợt (chi nhánh chỉ thấy của mình) | 200 |
| GET | `changesets/:id/archives/:officeCode` | tải ZIP; ghi lần tải đầu | 403 `OutsideOfficeArea`, 410 (hết hạn 7 ngày) |
| GET | `archives` | archive của mọi đợt (chi nhánh chỉ thấy của mình) | 200 |

`OperationsController` (`/api/government/*`, guard cả class, **miễn** rate limit):

| Method | Route | Việc | Mã chính |
|---|---|---|---|
| GET | `operations/overview` | tình trạng registry, tổng hàng chờ, cảnh báo dạng mã | 200 |
| GET | `queue` | hàng chờ chung ba thủ tục, cũ nhất trước; chi nhánh chỉ thấy địa bàn mình | 200 |
| POST | `queue/:kind/:id/withdraw` | rút mục (`kind` = issuance, transfer, revocation); chuyển nhượng `PENDING` phải dùng reject | 403, 409 `ItemInOpenDraft`, 409 |

## 3. Chỉ trung tâm (`ApiKeyGuard` + `@CentralOnly()`, HQ/CS2/CS3)

| Method | Route | Việc | Mã chính |
|---|---|---|---|
| POST | `/api/government/import` | nhập CSV; `?dryRun=true` chỉ kiểm và đếm | 400, 403 `CentralScopeRequired` |
| POST | `/api/government/issuance-requests` | đưa thửa `IMPORTED` vào hàng chờ cấp; sinh secret chủ lúc này | 409 (không IMPORTED, đã chờ), 409 `PredecessorNotRevoked` |
| GET | `/api/government/issuance-requests` | danh sách đề nghị cấp | 200 |
| POST | `/api/government/changesets` | tạo nháp đợt (khoá tư vấn, gắn mục có điều kiện) | 409 `QueueChanged`, 409 (đã có nháp mở, hàng chờ rỗng, xung đột trên một thửa), 409 `PredecessorNotRevoked` |
| POST | `/api/government/changesets/:id/confirm` | đọc `latestRoot` từ chain, chiếu lại, ghi mọi thứ trong một `$transaction` | 409 (đã đóng), 422 (root trên chain khác root nháp; root chiếu lại khác root đã ký) |
| DELETE | `/api/government/changesets/:id` | huỷ nháp, trả mục về hàng chờ | 409 |
| POST | `/api/government/changesets/:id/archives/acknowledge-expiry` | ghi nhận archive hết hạn chưa tải, xoá zip; `@HttpCode(200)` | 200 |
| GET | `/api/government/operations/offices` | số liệu theo văn phòng | 200 |
| POST | `/api/government/queue/:kind/:id/hold` | giữ mục khỏi đợt tới (kèm lý do) | 409 `ItemInOpenDraft` |
| POST | `/api/government/queue/:kind/:id/release` | thả mục đã giữ | 409 `ItemInOpenDraft` |

## Mã lỗi có `reason` (thân `{ reason, message }`)

| HTTP | `reason` | Nơi ném |
|---|---|---|
| 403 | `CentralScopeRequired` | `common/central-only.guard.ts:17`, `operations/queue.service.ts:112` |
| 403 | `OutsideOfficeArea` | `common/office-scope.ts:13`, `government/round-archive.service.ts:74`, `operations/queue.service.ts:149` |
| 409 | `QueueChanged` | `government/changeset.service.ts:292` |
| 409 | `ItemInOpenDraft` | `operations/queue.service.ts:191` |
| 409 | `ProcedureOpen` | `proof/attestation.service.ts:156` |
| 409 | `PredecessorNotRevoked` | `lineage/lineage.service.ts:72` |
| 422 | `StaleTimestamp`, `InvalidProof`, `RootMismatch`, `AttestationExpired`, `InvalidAttestation` | `proof/proof.service.ts:312` (verify), `transfers/transfers.service.ts:243` (approve, lỗi decode từ contract) |

Mã không có `reason` (chỉ `message`): 410 thửa đã thu hồi (`proof/issued-property.ts:16`, `transfers/transfers.service.ts:357`) và archive hết hạn (`government/round-archive.service.ts:95`); 409 một nháp mỗi lúc (`common/draft-lock.service.ts:37`); 503 mất RPC (`chain/chain.service.ts:235`) và bảng node lệch (`tree/node-store.service.ts:130`, `proof/proof.service.ts:94`).
