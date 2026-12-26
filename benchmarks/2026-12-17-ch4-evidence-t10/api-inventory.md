# Kiểm kê API back end (E3, 17/12/2026, commit 48621b4)

Lấy từ code, không từ `openapi.json` (đã cũ). Lệnh dùng:

```
grep -rn "@Controller" web-app/backend/src --include=*.ts
grep -nE "@Controller|@(Get|Post|Put|Delete|Patch)\(|@UseGuards|@CentralOnly|@SkipThrottle|@HttpCode|@Header\(|@Throttle" web-app/backend/src/*/*.controller.ts
grep -rnE "new (Conflict|Forbidden|Gone|UnprocessableEntity|ServiceUnavailable|NotImplemented|NotFound|BadRequest|Unauthorized)Exception" web-app/backend/src --include=*.ts   # bỏ *.spec.ts
grep -rn "reason:" web-app/backend/src --include=*.ts                                                            # bỏ *.spec.ts
git diff --stat 32b61c4 48621b4 -- web-app/backend/src
```

rồi đọc từng controller và service nó gọi. Mọi `file:line` dưới đây tính từ `web-app/backend/src/`.

Tiền tố toàn cục `/api` (`main.ts:33`, `setGlobalPrefix('api')`). OpenAPI: `SwaggerModule.setup('api/docs', …)` (`swagger.ts:62-64`, gọi sau tiền tố, `main.ts:35-36`), JSON ở `/api/docs-json` (ghi ở `swagger.ts:9`); chỉ bật khi `ENABLE_SWAGGER=1` hoặc `NODE_ENV !== 'production'` (`swagger.ts:14-16`).

**7 controller, 40 route.** Cách đếm: mỗi decorator `@Get/@Post/@Put/@Delete` là một route (một cặp method + path). Ba route ghi của `records` (`POST /api/records`, `PUT` và `DELETE /api/records/:propertyId`) tính là 3, dù cả ba trả 501. Ba route `queue/:kind/:id/{hold,release,withdraw}` tính mỗi động từ một lần; `:kind` (issuance, transfer, revocation) là tham số đường dẫn, không nhân thành 9. Không tính Swagger UI và `docs-json`; `main.ts` không đăng ký route nào ngoài controller.

| Controller | Tệp | Route |
|---|---|---|
| `GovernmentController` | `government/government.controller.ts:79` | 18 |
| `OperationsController` | `operations/operations.controller.ts:42` | 6 |
| `TransfersController` | `transfers/transfers.controller.ts:42` | 5 |
| `RecordsController` | `records/records.controller.ts:32` | 5 |
| `ProofController` | `proof/proof.controller.ts:55` | 3 |
| `HistoryController` | `history/history.controller.ts:24` | 2 |
| `PublicConfigController` | `public-config/public-config.controller.ts:39` | 1 |

Theo nhóm: **công khai 11, văn phòng 19, chỉ trung tâm 10**. Theo rate limit: **16 route bị giới hạn** (records 5, history 2, proof 3, public 1, transfers 5), **24 route miễn** (government 18, operations 6).

Guard và kiểm tra chung:
- **Công khai**: không guard.
- **Văn phòng**: `ApiKeyGuard` (`common/api-key.guard.ts:38-49`) đọc header `x-gov-api-key` (`:6`) và đổi thành `Actor` qua `resolveActor` (`common/actor-resolver.ts`): khoá trong env `GOV_API_KEY` là văn phòng `HQ` (tra ở `:15`, so sánh bằng `timingSafeEqual`, `:48`); khoá khác tra theo hash trong `OfficeCredential` với `revokedAt: null` (`:27-28`). Thiếu hoặc sai khoá → 401 (`api-key.guard.ts:45`). Mọi route văn phòng và trung tâm đều có thể trả 401.
- **Chỉ trung tâm**: thêm `@CentralOnly()` (`common/central-only.guard.ts:26`, chạy sau `ApiKeyGuard`) → 403 `{reason: 'CentralScopeRequired'}` (`:17-18`). Mọi route trong bảng 3 đều có thể trả mã này.
- **Kiểm đầu vào**: `ValidationPipe` toàn cục với `whitelist`, `forbidNonWhitelisted`, `transform` (`main.ts:19-25`) → 400 cho body/query sai; `ParseIntPipe` trên mọi `:id` → 400 khi `:id` không phải số nguyên.

## 1. Công khai (không guard; 60/phút/IP)

| Method | Route | Việc | Mã chính | file:line |
|---|---|---|---|---|
| GET | `/api/records` | danh sách thửa, chỉ 5 trường công khai (`propertyId`, `ownerCommitment`, `status`, `leaf`, `rootVersion`); trang mặc định 50, tối đa 200 (`common/pagination.ts:14,21`) | 200 | `records/records.controller.ts:36` |
| GET | `/api/records/:propertyId` | một thửa, cùng 5 trường | 404 (`records/records.service.ts:51`) | `records/records.controller.ts:45` |
| POST | `/api/records` | chặn tạo: tạo qua `POST /api/government/import` | 501 (`records/records.service.ts:57`) | `records/records.controller.ts:53` |
| PUT | `/api/records/:propertyId` | chặn sửa: sửa bản ghi đổi lá, phải qua luồng văn phòng | 501 (`records/records.service.ts:64`) | `records/records.controller.ts:63` |
| DELETE | `/api/records/:propertyId` | chặn xoá (D29) | 501 (`records/records.service.ts:71`) | `records/records.controller.ts:75` |
| GET | `/api/records/:propertyId/history` | sự kiện của thửa, cũ nhất trước, kèm giấy tiền nhiệm và kế nhiệm trực tiếp; sự kiện thu hồi chỉ có `reasonCode` + `detailHash` | 200; `propertyId` không tồn tại vẫn trả 200 với `events: []` (không có 404) | `history/history.controller.ts:31` |
| GET | `/api/records/:propertyId/lineage` | tổ tiên (thế hệ âm) và hậu duệ (thế hệ dương) qua các lần cấp lại, tối đa 200 nút, `truncated` khi bị cắt | 404 (`history/history.controller.ts:66`) | `history/history.controller.ts:56` |
| GET | `/api/proof/:propertyId` | Merkle path hiện hành; kiểm thửa **trước** rồi mới so `If-None-Match` (`proof/proof.service.ts:153-156`); `ETag: "v<rootVersion>-p<propertyId>"`, khớp → 304; `Cache-Control: public, max-age=60, stale-while-revalidate=600` (`proof.controller.ts:100`); path lệch root trên chain → không ETag, `no-store` (`:91-93`) | 304, 400 (chưa cấp), 404, 410 (đã thu hồi), 503 (bảng node lệch, mất RPC) | `proof/proof.controller.ts:62` |
| GET | `/api/proof/:propertyId/attestation` | ký EIP-712 `StatusAttestation` (propertyId, ownerCommitment trong DB, `latestRoot`, hạn now + 600 s) bằng `ATTESTER_PRIVATE_KEY`; `Cache-Control: no-store` (`:130`) | 400 (chưa cấp), 404, 409 `ProcedureOpen`, 410, 503 (mất RPC) | `proof/proof.controller.ts:110` |
| POST | `/api/proof/verify` | kiểm proof như contract: `StaleTimestamp` → `InvalidProof` → `RootMismatch` → (ownership/mortgage) `AttestationExpired` → `InvalidAttestation`; `onChain: true` hỏi thêm contract; `@HttpCode(HttpStatus.OK)` | 200 `{valid: true}`, 400 (số public signal không khớp mạch nào, `circuitType` mâu thuẫn: `proof.service.ts:294,298`), 422 `{valid: false, reason, message, details}`, 503 (thiếu vkey `proof.service.ts:275`, mất RPC) | `proof/proof.controller.ts:134` (`@HttpCode` ở `:137`) |
| GET | `/api/public/config` | `network`, `chainId`, địa chỉ `RootRegistry` và `LandRegistryVerifier` (`public-config/public-config.service.ts:27-36`); không RPC URL, không địa chỉ authority, không root. Route vẫn chạy nhưng frontend không còn gọi (xem mục "Khác so với bản 09/12") | 200 | `public-config/public-config.controller.ts:43` |

## 2. Văn phòng: chi nhánh và trung tâm (`ApiKeyGuard`)

`TransfersController` (guard đặt **từng method**, không miễn rate limit):

| Method | Route | Việc | Mã chính | file:line |
|---|---|---|---|---|
| POST | `/api/transfers/preview` | sinh secret người mua (`generateOwnerSecret`, `transfers.service.ts:87`), tính commitment mới, path cũ, path trong cây chiếu, root dự kiến, `rootVersion`; không lưu gì | 400 (chưa cấp `:363`, không `FREE` `:370`, `landUserType = CDS` `:381`), 403 `OutsideOfficeArea`, 404, 410 (`:357`), 503 | `transfers/transfers.controller.ts:46-47` |
| POST | `/api/transfers` | nộp yêu cầu: 7 public signal khớp yêu cầu, secret thuộc (0, p) và mở đúng commitment, độ mới, proof hợp lệ off-chain, root cũ còn là `latestRoot`, thửa không có chuyển nhượng `PENDING`/`APPROVED` hay thu hồi `PENDING`; lưu secret cùng lần insert (`:167-180`) | 400 (`:319-340`), 403, 404, 409 (`:149`, `:160`), 410, 422 (stale `:298`, proof hỏng `:305`, root cũ `:130`), 503 | `transfers/transfers.controller.ts:65-66` |
| GET | `/api/transfers` | danh sách, lọc `?status`; chi nhánh chỉ thấy địa bàn mình (`transfers.service.ts:188`); qua `toTransferRequestDto` | 200 | `transfers/transfers.controller.ts:92-93` |
| POST | `/api/transfers/:id/approve` | kiểm độ mới, rồi `verifyTransfer` bằng `staticCall` trên chain; `PENDING → APPROVED`, không công bố; `RootMismatch` thì tự từ chối yêu cầu (`:240-242`) | 403, 404, 409 (không còn `PENDING`, `:404`), 422 (stale: chỉ `message`, `:228`; lỗi từ contract: `{reason, message, details}`, `:243`) | `transfers/transfers.controller.ts:104-105` |
| POST | `/api/transfers/:id/reject` | từ chối, xoá `newOwnerSecret`, lưu lý do nếu có (`:273-287`) | 403, 404, 409 | `transfers/transfers.controller.ts:130-131` |

`GovernmentController` (`/api/government/*`, `@UseGuards(ApiKeyGuard)` cả class ở `:80`, `@SkipThrottle()` ở `:78`):

| Method | Route | Việc | Mã chính | file:line |
|---|---|---|---|---|
| GET | `/api/government/me` | `Actor` của khoá: mã, tên, loại văn phòng + `scope` | 401 | `government/government.controller.ts:92` |
| GET | `/api/government/status` | `network`, `chainId`, `contractAddress`, `authority`, root trên chain và trong DB, `inSync` (`government.service.ts:120-140`); `authority` nay lấy từ `deployments/<network>.json` (`chain/chain.service.ts:130-132`) | 503 (mất RPC) | `government/government.controller.ts:105` |
| GET | `/api/government/properties` | danh sách tóm tắt, lọc `?status=` (`IMPORTED`/`ISSUED`/`REVOKED`), `total` đếm cùng bộ lọc | 400 (status lạ, `government.service.ts:59`) | `government/government.controller.ts:117` |
| GET | `/api/government/properties/:propertyId` | tóm tắt + 8 trường mô tả của giấy (`government.service.ts:36-46`) | 404 (`government.service.ts:114`) | `government/government.controller.ts:136` |
| GET | `/api/government/drafts/open` | `{draft: null}` hoặc nháp đợt đang mở, cùng dạng lúc tạo | 200 | `government/government.controller.ts:191` |
| POST | `/api/government/revocations` | đề nghị thu hồi, `reasonCode` 1–5 (`revocation.service.ts:18-24`), `detailHash = keccak256(detailText)`; trả `{id, propertyId, detailHash}` | 400 (`reasonCode`, `:43`), 403 `OutsideOfficeArea`, 404 (`:51`), 409 (không `ISSUED` `:55`, đã có thu hồi chờ `:64`, có chuyển nhượng mở `:74`) | `government/government.controller.ts:232` |
| GET | `/api/government/pending-changes` | issuance `READY` + transfer `APPROVED` + revocation `PENDING`, chưa giữ, chưa vào nháp; chi nhánh chỉ địa bàn mình; kèm `revocationCap` (`changeset.service.ts:132-147`) | 200 | `government/government.controller.ts:243` |
| GET | `/api/government/changesets` | danh sách đợt, số mục theo loại, số archive đã tải; không có byte archive (`changeset.service.ts:805-827`) | 200 | `government/government.controller.ts:302` |
| GET | `/api/government/changesets/:id/archives` | archive từng văn phòng của một đợt, không có zip; chi nhánh chỉ thấy của mình | 404 (`round-archive.service.ts:28`) | `government/government.controller.ts:313` |
| GET | `/api/government/changesets/:id/archives/:officeCode` | tải ZIP; ghi lần tải đầu (`round-archive.service.ts:104-110`) | 403 `OutsideOfficeArea` (`:74`), 404 (`:86`, `:101`), 410 (hết hạn 7 ngày, zip bị xoá, `:88-99`) | `government/government.controller.ts:325` |
| GET | `/api/government/archives` | archive của mọi đợt (xoá zip hết hạn trước, `round-archive.service.ts:33`); chi nhánh chỉ thấy của mình | 200 | `government/government.controller.ts:367` |

`OperationsController` (`/api/government/*`, `@UseGuards(ApiKeyGuard)` cả class ở `:43`, `@SkipThrottle()` ở `:41`):

| Method | Route | Việc | Mã chính | file:line |
|---|---|---|---|---|
| GET | `/api/government/operations/overview` | trạng thái registry, tổng hàng chờ, cảnh báo dạng mã, kiểm role của authority và attester (`operations.service.ts:69-99`) | 503 (mất RPC) | `operations/operations.controller.ts:50` |
| GET | `/api/government/queue` | hàng chờ chung ba thủ tục, cũ nhất trước; lọc `kind`, `officeCode`, `held`, `olderThanDays`; chi nhánh chỉ địa bàn mình | 400 (query sai; `officeCode` lạ khi là trung tâm, `queue.service.ts:159`), 403 `OutsideOfficeArea` (chi nhánh nêu văn phòng khác, `:149`) | `operations/operations.controller.ts:74` |
| POST | `/api/government/queue/:kind/:id/withdraw` | rút mục; issuance và transfer chỉ trung tâm (kiểm trong service, `queue.service.ts:111-116`), revocation thêm chi nhánh của thửa (`:118`); transfer chỉ rút khi `APPROVED`; xoá secret (`:127-138`); `@HttpCode(200)` | 400 (`kind` lạ, `:49`), 403 `CentralScopeRequired` / `OutsideOfficeArea`, 404 (`:182`), 409 (không mở `:188`, `ItemInOpenDraft` `:191`, transfer `PENDING` `:122`, đổi giữa chừng `:214`) | `operations/operations.controller.ts:122` (`@HttpCode` ở `:123`) |

## 3. Chỉ trung tâm (`ApiKeyGuard` + `@CentralOnly()`, HQ/CS2/CS3)

| Method | Route | Việc | Mã chính | file:line |
|---|---|---|---|---|
| POST | `/api/government/import` | nhập CSV (multipart, trường `file`); `?dryRun=true` chỉ kiểm và đếm; lỗi từng dòng nằm trong kết quả | 400 (thiếu file `government.controller.ts:184`; CSV không đọc được `import/import.service.ts:93`) | `government/government.controller.ts:150-151` |
| POST | `/api/government/issuance-requests` | đưa thửa `IMPORTED` vào hàng chờ cấp; sinh secret chủ lúc này, giữ trên `IssuanceRequest` (`issuance-request.service.ts:55-71`) | 404 (`issuance-request.service.ts:31`), 409 (không `IMPORTED` `:36`, đã chờ `:48`), 409 `PredecessorNotRevoked` (`:53`) | `government/government.controller.ts:205-206` |
| GET | `/api/government/issuance-requests` | danh sách đề nghị cấp, lọc `?status=READY/PUBLISHED/WITHDRAWN` | 400 (`government.controller.ts:67`) | `government/government.controller.ts:223-224` |
| POST | `/api/government/changesets` | tạo nháp đợt: `pg_advisory_xact_lock`, một nháp mỗi lúc, chiếu root, gắn mục bằng `updateMany` có điều kiện | 409 (đã có nháp `common/draft-lock.service.ts:37`; hàng chờ rỗng `changeset.service.ts:202`; thiếu hoặc sai secret `:215,223,230`; xung đột trên một thửa `:352-388`), 409 `QueueChanged` (`:292`), 409 `PredecessorNotRevoked` (`:238`), 422 (thửa mất hoặc sai trạng thái, `:731,743,761`) | `government/government.controller.ts:256-257` |
| POST | `/api/government/changesets/:id/confirm` | xoá zip hết hạn, bỏ cache rồi đọc `latestRoot` từ chain, chiếu lại, ghi mọi thứ trong một `$transaction`; `txHash` chỉ là nhãn | 404 (`:478`), 409 (đã đóng `:480`), 422 (thiếu/sai secret `:487,494,501`; root trên chain khác root nháp `:519`; root chiếu lại khác root đã ký `:537`; thửa sai trạng thái; thiếu văn phòng HQ `round-archive.builder.ts:116`), 503 | `government/government.controller.ts:277-278` |
| DELETE | `/api/government/changesets/:id` | huỷ nháp, trả mục về hàng chờ | 404 (`:786`), 409 (`:790`) | `government/government.controller.ts:294-295` |
| POST | `/api/government/changesets/:id/archives/acknowledge-expiry` | ghi nhận archive hết hạn chưa tải, xoá zip; trả `{acknowledged}`; `@HttpCode(200)` | 404 (`round-archive.service.ts:53`) | `government/government.controller.ts:351-353` |
| GET | `/api/government/operations/offices` | hàng chờ theo văn phòng + thửa chưa gán văn phòng | 200 | `operations/operations.controller.ts:62-63` |
| POST | `/api/government/queue/:kind/:id/hold` | giữ mục khỏi đợt tới, kèm lý do ≤ 500 ký tự (`operations/dto/queue.dto.ts:61-64`); `@HttpCode(200)` | 400, 404, 409 (không mở, `ItemInOpenDraft`) | `operations/operations.controller.ts:88-90` |
| POST | `/api/government/queue/:kind/:id/release` | thả mục đã giữ; `@HttpCode(200)` | 400, 404, 409 (không mở, `ItemInOpenDraft`) | `operations/operations.controller.ts:107-109` |

## 4. Phạm vi địa bàn

`assertCanActOn` (`common/office-scope.ts:10-18`, 403 `OutsideOfficeArea` khi chi nhánh đụng thửa có `landOfficeId` khác) được gọi ở bốn chỗ:
- `transfers/transfers.service.ts:350` (`requireTransferableProperty`) → `POST /api/transfers/preview` và `POST /api/transfers`;
- `transfers/transfers.service.ts:402` (`requirePendingRequest`) → `approve` và `reject`;
- `government/revocation.service.ts:53` → `POST /api/government/revocations`;
- `operations/queue.service.ts:118` → `withdraw` khi `kind = revocation`.

Hai chỗ ném cùng `reason` nhưng không qua `assertCanActOn`: tải archive của văn phòng khác (`government/round-archive.service.ts:73-79`) và `GET /api/government/queue` khi chi nhánh nêu `officeCode` khác (`operations/queue.service.ts:147-154`).

403 `CentralScopeRequired`: mọi route có `@CentralOnly()` (`common/central-only.guard.ts:17`), cộng một kiểm trong service: `withdraw` với `kind` là issuance hoặc transfer (`operations/queue.service.ts:111-116`).

## Mã lỗi có `reason` (thân `{ reason, message }`, có khi thêm `details`)

| HTTP | `reason` | Nơi ném | Route |
|---|---|---|---|
| 403 | `CentralScopeRequired` | `common/central-only.guard.ts:17-18`, `operations/queue.service.ts:112-113` | 10 route chỉ trung tâm; `withdraw` issuance/transfer |
| 403 | `OutsideOfficeArea` | `common/office-scope.ts:13-14`, `government/round-archive.service.ts:74-75`, `operations/queue.service.ts:149-150` | preview, submit, approve, reject, revocations, withdraw revocation, tải archive, `GET queue` |
| 409 | `QueueChanged` | `government/changeset.service.ts:292-293` | `POST changesets` |
| 409 | `ItemInOpenDraft` | `operations/queue.service.ts:191-192` | hold, release, withdraw |
| 409 | `ProcedureOpen` | `proof/attestation.service.ts:156-157` | `GET /api/proof/:propertyId/attestation` |
| 409 | `PredecessorNotRevoked` | `lineage/lineage.service.ts:72-73` (gọi từ `issuance/issuance-request.service.ts:53` và `government/changeset.service.ts:238`) | `POST issuance-requests`, `POST changesets` |
| 422 | `StaleTimestamp`, `InvalidProof`, `RootMismatch`, `AttestationExpired`, `InvalidAttestation`, `Unknown` | `proof/proof.service.ts:312` (verify, gọi ở `:183,188,202,218,237`, thân có thêm `valid: false`), `transfers/transfers.service.ts:243-244` (approve, lỗi decode từ contract). Kiểu `ProofRejectedError` ở `chain/chain.service.ts:74-90`, decode revert ở `:334-371`; `Unknown` khi revert không decode được, kể cả lỗi RPC trong `staticCall` (`:368-371`); `AttestationExpired`/`InvalidAttestation` off-chain ở `proof/attestation.service.ts:111-140` | verify, approve |

Mã không có `reason` (chỉ `message`): 401 thiếu/sai khoá (`common/api-key.guard.ts:45`); 410 thửa đã thu hồi (`proof/issued-property.ts:16`, `transfers/transfers.service.ts:357`) và archive hết hạn (`government/round-archive.service.ts:95`); 409 một nháp mỗi lúc (`common/draft-lock.service.ts:37`); 422 approve khi proof đã quá hạn (`transfers/transfers.service.ts:228`); 501 ba route ghi của records (`records/records.service.ts:57,64,71`); 503 mất RPC (`chain/chain.service.ts:223`), bảng node lệch (`tree/node-store.service.ts:130`, `proof/proof.service.ts:94`), thiếu vkey (`proof/proof.service.ts:275`).

## Rate limit

`app.module.ts:62` đặt `THROTTLE_LIMIT = Number(process.env.THROTTLE_LIMIT ?? 60)`; `:66` đăng ký `ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: THROTTLE_LIMIT }])`; `:81` đặt `ThrottlerGuard` làm `APP_GUARD` toàn cục → mặc định 60 request mỗi phút mỗi IP (comment `:31`). Vượt ngưỡng → 429 (`ThrottlerException` của `@nestjs/throttler` 6.5.0 dùng `HttpStatus.TOO_MANY_REQUESTS`). **Miễn**: chỉ `GovernmentController` (`government/government.controller.ts:78`) và `OperationsController` (`operations/operations.controller.ts:41`) có `@SkipThrottle()`; không có `@Throttle` riêng ở đâu. **Vẫn bị giới hạn**: records, history, proof, public-config **và `TransfersController`** (route quầy có guard nhưng không miễn). Comment `app.module.ts:54-61` ghi `THROTTLE_LIMIT` chỉ để đo tải, không đặt khi triển khai thật.

## Khác so với bản 09/12

Về code: từ 32b61c4 đến 48621b4 chỉ ba tệp trong `web-app/backend/src` đổi (`chain/chain.service.ts`, `chain/chain.service.spec.ts`, `government/dto/government.response.dto.ts`), cả ba thuộc commit 79a6c5e (PR #21). PR #20 (041b001) không đụng tệp back end nào.

1. **Không thêm, không bớt route.** Vẫn 7 controller, 40 route; guard, `@SkipThrottle`, `@HttpCode` và mã lỗi của từng route không đổi.
2. **PR #20 không xoá `GET /api/public/config`.** Route vẫn ở `public-config/public-config.controller.ts:43`, module vẫn nạp ở `app.module.ts:78`. Portal resident nay ghim chain id và địa chỉ contract lúc build (D93): `web-app/frontend/src/lib/chain-config.ts:5` ghi D93 "replaced D58's `GET /api/public/config`", và grep `public/config` trong `web-app/frontend/src` và `blockchain/scripts` chỉ ra đúng dòng comment đó. Route còn lại là route thừa, không ai gọi. Comment đầu controller (`public-config.controller.ts:10-12`) vẫn nói portal học chain từ API "never from a `NEXT_PUBLIC_` copy baked into its bundle at build time", nay trái với D93; comment `:34-36` còn nhắc bucket 12/phút của proof, trong khi `app.module.ts:36-41` ghi bucket đó đã bỏ.
3. **PR #21: back end chỉ đọc chain.** `ChainService` nối hai contract qua `ethers.JsonRpcProvider` (`chain/chain.service.ts:108-117`), không còn đọc `AUTHORITY_PRIVATE_KEY`/`PRIVATE_KEY` và không còn `ethers.Wallet`; khoá duy nhất còn lại là `ATTESTER_PRIVATE_KEY` (`proof/attestation.service.ts:42`). `authorityAddress` nay là `deployment.authority.address` (`chain/chain.service.ts:130-132`), không phải địa chỉ của khoá back end. Ảnh hưởng tới route: trường `authority` của `GET /api/government/status` (`government/government.service.ts:131`) và phép kiểm role authority trong `GET /api/government/operations/overview` (`operations/operations.service.ts:94`) nay nói về tài khoản ghi trong `deployments/<network>.json`. Hình dạng phản hồi không đổi (chỉ sửa mô tả DTO, `government.response.dto.ts:46`).
4. **Số dòng dời:** 503 mất RPC nay ở `chain/chain.service.ts:223` (bản cũ ghi `:235`). Các `file:line` khác của bảng `reason` cũ vẫn đúng.

Sửa và bổ sung cho bản 09/12 (code không đổi, bản cũ ghi thiếu hoặc sai):

5. `GET /api/records/:propertyId/history` **không trả 404**: `listFor` chỉ `findMany` (`history/property-event.service.ts:123-128`), controller không ném lỗi (`history/history.controller.ts:39-53`), nên `propertyId` lạ cho 200 với danh sách rỗng. Bản cũ ghi 404.
6. `GET /api/government/queue` có thể trả 403 `OutsideOfficeArea` và 400 (`operations/queue.service.ts:149,159`); bản cũ ghi chỉ 200.
7. `reason` còn có giá trị `Unknown` (`chain/chain.service.ts:81,368-371`) ở 422 của approve và của verify khi `onChain: true`; bản cũ thiếu.
8. Route bị giới hạn có thể trả 429; bản cũ không nêu.
9. `POST changesets` còn có 422 (`changeset.service.ts:731,743,761`); `confirm` còn có 404, 422 thiếu/sai secret và thiếu HQ, 503; `POST issuance-requests` còn có 404; `acknowledge-expiry` và `GET changesets/:id/archives` có 404; `hold`/`release` còn có 400, 404 và 409 "không mở"; `withdraw` còn có 400 và 404; attestation còn có 400 và 503; preview còn có 400 cho thửa không `FREE` hoặc `CDS` và 503.
10. Bản cũ ghi `assertCanActOn` áp ở "submit/approve/reject chuyển nhượng, tạo thu hồi, rút mục thu hồi, tải archive". Đúng hơn: `assertCanActOn` áp cả ở **preview** (qua `requireTransferableProperty`); tải archive và `GET queue` ném cùng `reason` bằng `ForbiddenException` riêng, không qua `assertCanActOn` (mục 4).
11. Swagger chỉ bật khi `ENABLE_SWAGGER=1` hoặc `NODE_ENV !== 'production'` (`swagger.ts:14-16`); bản cũ không nêu.

## Route trả secret

Hai route, cả hai cần khoá văn phòng:

| Route | Secret | Bằng chứng |
|---|---|---|
| `POST /api/transfers/preview` (văn phòng, có rate limit) | `newOwnerSecret` của người mua, trong JSON phản hồi; chưa lưu vào DB lúc này | sinh ở `transfers/transfers.service.ts:87`, trả ở `:102`; trường DTO `transfers/dto/transfer.response.dto.ts:100-101` |
| `GET /api/government/changesets/:id/archives/:officeCode` (văn phòng; chi nhánh chỉ tải archive của mình) | ZIP, mỗi thửa một thư mục có `secret.json` = `{propertyId, ownerSecret}`: secret chủ cho thửa cấp mới, secret người mua cho thửa chuyển nhượng; hết hạn 7 ngày thì 410 và zip bị xoá | controller `government/government.controller.ts:325-349`; `secret.json` ở `issuance/issuance.service.ts:121-123`, nội dung `issuance/receipt.builder.ts:85-89`; nguồn secret `government/round-archive.builder.ts:51` (issuance) và `:57` (transfer); hạn `government/round-archive.service.ts:88-99` |

Đã kiểm, **không** trả secret:
- Serializer liệt kê từng trường, không có trường secret: `issuance/issuance-request.serializer.ts:10-22` (không `ownerSecret`), `transfers/transfer-request.serializer.ts:18-34` (không `newOwnerSecret`), `government/revocation.serializer.ts:7-24`, `history/property-event.serializer.ts:6-18`. Các route dùng chúng: `POST/GET issuance-requests`, `POST/GET /api/transfers`, `reject`, `pending-changes`.
- Hàng chờ: `QUEUE_SELECT` (`operations/queue.service.ts:33-43`) và `toQueueItem` (`operations/queue-item.ts:35-54`) cho `GET queue`, hold, release, withdraw.
- Nháp đợt: `toDraftDetail` chỉ có id, `newRoot` và calldata thu hồi (`government/changeset.service.ts:433-447`) cho `POST changesets` và `GET drafts/open`; `confirm` trả id và `rootVersion` (`:695-702`); `GET changesets` chọn cột cụ thể (`:806-819`); danh sách archive bỏ `zip` (`government/round-archive.service.ts:10-19`).
- Bảng `Property` không có cột secret; secret chỉ nằm ở `IssuanceRequest.ownerSecret` và `TransferRequest.newOwnerSecret` (`prisma/schema.prisma:354,461`), và `confirm` xoá cả hai trong cùng `$transaction` ghi archive (`changeset.service.ts:582,600`).
- `POST /api/transfers` **nhận** `newOwnerSecret` trong body (`transfers/dto/transfer.dto.ts:45-46`) nhưng phản hồi đi qua serializer, không trả lại.

Ghi chú bên lề (không phải secret của chủ): `RevocationDto` có `detailText`, lý do thu hồi dạng văn bản (`government/revocation.serializer.ts:12`), lộ ra ở `GET /api/government/pending-changes` (route văn phòng); route công khai `history` chỉ có `reasonCode` + `detailHash`.
