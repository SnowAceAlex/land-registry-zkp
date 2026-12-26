# E3. Ca tấn công và rò rỉ thông tin (EC6, EC10)

Chạy 18/12 (tối) và 19/12/2026 (sáng) trên mạng Hardhat cục bộ, CSDL riêng `land_registry_ch5_e3` (20 thửa, 5 chi nhánh), backend bản build có sẵn, frontend `next dev`, Chrome headless. Không dùng Sepolia. `logs/05:3` nghĩa là `logs/05-…txt` dòng 3. Bảng đủ các ca: `attack-matrix.csv`. Đường dẫn `resident/` là `web-app/frontend/src/features/resident/`.

## 1. Kết luận đề xuất

**EC10: chưa đạt theo câu chữ hiện tại.** Từng vế của tiêu chí:

| Vế | Kết quả | Vì sao |
|---|---|---|
| Mỗi ca bị từ chối kèm lý do có tên | một phần | Mọi ca giả mạo proof đều bị từ chối. Ca sửa CSDL có tính toán (2.4), trộm ví và trộm khoá ký xác nhận thì không bị từ chối |
| Cùng lý do trong và ngoài chain | không | Ba loại proof cho hai tên khác nhau (2.2), và xác nhận vừa ký bị contract từ chối (2.3) |
| Không tạo được proof mới khi tắt registry server | đạt | `logs/09:1-79` |
| Không proof nào được chấp nhận khi không có chain | **không** | Trang kết luận "Valid (Accepted)" khi node không trả lời (2.1) |

**EC6: đạt với proof và contract, chưa đạt với route mở.** Proof thật và event đúng như hai bảng. Route mở cho thấy thêm vài thứ mà `tab:data-exposure` không liệt kê. Đáng kể nhất: ai cũng biết được một thửa đang có hồ sơ chuyển nhượng hay thu hồi chưa publish (mục 4).

## 2. Phát hiện ảnh hưởng tới EC10

### 2.1 Trang kiểm chấp nhận proof khi không đọc được chain

Chặn mọi request tới node RPC, trang vẫn ra "Valid (Accepted)", với ba kiểm tra "Could not check":

| Proof | Kết luận trên trang | Nguồn |
|---|---|---|
| thật (sở hữu; chuyển nhượng; tab Issuer audit) | Valid (Accepted) | `logs/05:3,4,10` |
| root cũ | Valid (Accepted) | `logs/05:5` |
| không có xác nhận | Valid (Accepted) | `logs/05:6` |
| xác nhận do người lạ ký | Valid (Accepted) | `logs/05:7` |
| proof bị sửa; proof quá giờ | Invalid (Rejected) | `logs/05:8,9` |

Node chỉ hỏng một phần cũng vậy:

- Đọc được root nhưng hỏng ở lời gọi `verifyOwnership`, `verifyMortgage` hay `verifyTransfer`: vẫn "Valid (Accepted)", kiểm tra 5 "Could not check" (`logs/07:2-5`).
- Hỏng ở lời đọc `hasRole`: proof mang xác nhận của **người lạ** cũng được chấp nhận (`logs/07:8`).

Nguyên nhân:

1. `resident/shell/chain-config-cache.ts:40-42`: từ D93 (commit 041b001, 13/12) `loadChainConfig()` chỉ đọc cấu hình ghim sẵn, không gọi mạng. Vì vậy `resident/verify/components/verify-workbench.tsx:153` luôn đặt `chainReachable = true`.
2. `verify-workbench.tsx:182-185` (đọc root), `:212-214` (đọc quyền) và `:227-230` (gọi contract) chỉ ghi `unavailable`, không đổi `chainReachable`.
3. `resident/verify/lib/proof-pipeline.ts:84` bỏ qua `unavailable` và trả `done` ở dòng 109. `resident/verify/lib/trust-summary.ts:83` chỉ ra `unknown` khi `chainReachable === false`.

Test tự động không bắt được: `trust-summary.test.ts:93` tự truyền `chainReachable: false`, trạng thái mà trang không bao giờ tới khi node chết. `proof-pipeline.test.ts:137` còn khẳng định bỏ qua `unavailable` là đúng. Cả hai test đều xanh (`logs/40-tests.txt`).

Hệ quả: NFR-F2, hàng Denial of service của `tab:stride` (methodology.tex:1159-1164, "no proof is accepted unchecked") và Bước 8.2 của `ch5-run-sheet.md` (chờ "Inconclusive") đều sai với code hiện tại. Chưa sửa code, theo yêu cầu.

### 2.2 Ba loại proof cho hai lý do khác nhau

| Proof | Trang và API | Contract | Nguồn |
|---|---|---|---|
| không có xác nhận (sở hữu, sạch quyền) | `InvalidAttestation` | `AttestationExpired` | `data-two-defects.csv` ca 14, 15; `logs/04:9-10` |
| quá giờ và root cũ | `StaleTimestamp` | `RootMismatch` | ca 30; `logs/04:17` |
| quá giờ và bị sửa | `StaleTimestamp` | `InvalidProof` | ca 31; `logs/04:18` |

- Không có xác nhận: contract nhận `expiresAt = 0` nên báo hết hạn trước (`LandRegistryVerifier.sol:265`). Backend và trang xem là sai định dạng (`attestation.service.ts:111`). Bằng chứng cũ cũng vậy: `b-verify-open.txt:1` báo `InvalidAttestation`, `b-chain-open.txt:1` báo `AttestationExpired`.
- Hai ca còn lại do thứ tự: trang và API kiểm thời gian trước, contract kiểm proof rồi root trước. Chú thích của `tab:verifier-checks` đã nói thứ tự khác nhau, nhưng câu "use the same names for each failure" (methodology.tex:927-928) thì không đúng ở ba ca này.
- Ca thứ hai là **gian lận (b) nếu kiểm muộn**: proof của người bán làm trước đợt, kiểm sau hơn 10 phút, cho `StaleTimestamp` ngoài chain và `RootMismatch` trên chain (`logs/06:7-9`). Kiểm trong 10 phút thì cùng là `RootMismatch` (`logs/02:25-26`).

16 ca bị từ chối còn lại, gồm sáu proof có hai lỗi, cho cùng một tên ở API và contract (`data-two-defects.csv`). Trang cho cùng tên đó ở 15 ca; ca xác nhận sai định dạng thì trang không nhận file (`logs/04:15`).

### 2.3 Xác nhận vừa ký bị contract từ chối trong tối đa một block

Backend ký `expiresAt = now + 600` (`attestation.service.ts:80`). Contract từ chối nếu `expiresAt > block.timestamp + 600` (`LandRegistryVerifier.sol:266`). Block mới nhất luôn cũ hơn lúc ký, nên proof thật bị báo `InvalidAttestation` cho tới khi có block mới.

- Một block mỗi 12 giây: 12/12 lần bị từ chối lần đầu, được chấp nhận sau 5,8 đến 8,1 giây; API ngoài chain chấp nhận ngay (`logs/08:3-14`).
- Khi chain đứng yên, trang ra "Invalid (Rejected)", bốn kiểm tra đầu Passed, kiểm tra cuối Failed (`logs/08:21`). Thêm một block thì chấp nhận (`logs/08:25-26`).

Từ chối nhầm, không phải chấp nhận nhầm. Hàng `e-verify-fresh.txt` trong bằng chứng cũ là cùng hiện tượng.

### 2.4 Sửa bản ghi trong CSDL

| Kẻ xâm nhập làm gì | Kết quả | Nguồn |
|---|---|---|
| Sửa một trường của thửa đã cấp (diện tích; thế chấp sang FREE; commitment) | `GET /proof/:id` và preview trả 503 "The database row and the Merkle tree have diverged". Thửa đó không tạo được proof mới, thửa khác vẫn bình thường. `alerts []` | `logs/20:3-7,10-16,20-24` |
| Như trên, rồi một đợt không chứa thửa đó được publish | Giá trị sai không lên chain. Trả lại giá trị đúng là proof chạy lại | `logs/21:2-16` |
| **Sửa diện tích sau khi duyệt chuyển nhượng, trước khi lập đợt** | Lá sai vào root, đợt publish bình thường, `alerts []`. Người mua nhận receipt ghi 242,5 thay vì 142,5 m², receipt qua mọi kiểm tra, proof được API, contract và trang chấp nhận | `logs/21:17-45`; `logs/24:23` |
| **Sửa commitment và lá của thửa 206, dựng lại cây, chờ đợt kế tiếp** | Đợt sau chỉ có một thu hồi của thửa khác nhưng root mang theo bản ghi giả. Không cảnh báo. Kẻ xâm nhập chứng minh được sở hữu thửa 206 (API, contract, trang). Chủ thật không tạo được proof nữa | `logs/23:3-34`; `logs/24:22` |
| Sửa `newRoot` của đợt nháp | Cổng hiện và ký đúng root sai đó. Confirm trả 422 "Reprojected root … no longer matches the signed root …", nhưng root sai **đã lên chain**; mọi proof thật bị `RootMismatch` tới khi publish lại root đúng | `logs/22:6-28` |

Điểm cần nói trong bài:

- Trong ca dựng lại cây, từ lúc dựng tới đợt kế tiếp, proof của **mọi** thửa bị `RootMismatch` và quầy không nộp được chuyển nhượng (`logs/23:11-14`). Đó là dấu hiệu duy nhất, và `overview` vẫn báo `inSync true | alerts []` (`logs/23:8`), vì cảnh báo chỉ so root trên chain với bảng root đã lưu, không so với cây hay bản ghi (`operations/alerts.ts:50`).
- Sau đợt đó, **dựng lại cây từ bản ghi cho đúng root trên chain** (`logs/24:4-5`). Vậy phép so ở EC2 không chứng minh được bản ghi chưa bị sửa.
- Dấu vết còn lại: lịch sử công khai của thửa 206 ghi commitment cũ, khác commitment hiện tại, và không có lần chuyển nhượng nào (`logs/23:33-34`, `logs/24:9`). Trang tra cứu hiện cả hai giá trị nhưng không cảnh báo (`logs/38`). Không tìm thấy chỗ nào trong code so hai giá trị này. Receipt cũ của chủ thật vẫn khớp lá và path của nó (`logs/34:6-7`).
- Câu báo 503 gợi ý "run tree:bootstrap" (`node-store.service.ts:132`). Làm theo khi bản ghi đã bị sửa thì chính người vận hành hợp thức hoá bản ghi sai. (Suy luận từ hai lần chạy trên.)
- Cổng không tính lại root: `registry.ts:41` lấy thẳng `draft.newRoot`, `draft-panel.tsx:183` chỉ hiện nó.

### 2.5 Khoá bị trộm

| Khoá | Kết quả | Nguồn |
|---|---|---|
| Khoá ký xác nhận, thửa đang chuyển nhượng | Registry trả 409, nhưng xác nhận do kẻ trộm ký được API, contract và trang chấp nhận. Rút quyền trên chain thì `InvalidAttestation`, và **mọi** proof thật cũng bị từ chối tới khi đăng ký khoá mới. Đợt lên chain thì `RootMismatch` | `logs/33:4-12,22-23` |
| Ví publish, root lạ | Cảnh báo `ChainAheadOfDatabase`; proof thật bị `RootMismatch`. Admin rút quyền, đăng ký ví mới, publish lại root đúng thì hết | `logs/31:4-17` |
| Ví publish, cây ghi thửa 202 đang thế chấp là FREE | Người giữ thật của thửa 202 chứng minh được "sạch quyền", với **xác nhận do chính registry ký**; API, contract và trang chấp nhận cho tới khi root đúng được publish lại | `logs/32:1-10` |
| Ví publish, thu hồi thửa 224 ngay trên chain | Không gỡ được. Sau khi sửa root, `alerts` không còn nói gì; API và contract **chấp nhận** proof của thửa 224, trang **từ chối** | `logs/31:18-21` |
| Cơ quan đăng ký giả (cây và khoá riêng) | `RootMismatch` ở cả ba nơi | `logs/34:2-3` |
| Cơ quan cấp giả, chứng thư trùng hệt tên | Chỉ link 1 (root CA đã ghim) bắt được. Trang từ chối ở tab Issuer audit. Tab Standard không kiểm cơ quan cấp | `logs/35:1,11,74,91` |

Ghi chú cũ nói kẻ xâm nhập server có thể đưa địa chỉ contract giả cho trang kiểm: không còn đúng từ D93, địa chỉ nằm sẵn trong bản build.

## 3. Mười lăm ca của `brief-ch5.md` §3

| # | Ca | Kết quả | Nguồn mới | Bằng chứng cũ, nguyên văn |
|---|---|---|---|---|
| 1 | người bán xin xác nhận sau khi nộp | chặn, 409 | `logs/33:4` | `c-transfer-smoke.txt:10` "seller attestation refused (409 ProcedureOpen) ✓" |
| 2 | proof người bán từ trước đợt | chặn; cùng tên nếu kiểm trong 10 phút | `logs/02:25-26`, `logs/06:7-9` | `c-chain-after-round.txt:1` "ownership: REVERT RootMismatch" |
| 3 | thửa đã thu hồi | chặn, 410 | `logs/30:2-5` | `d-isRevoked.txt:1` "isRevoked(203) = true  isRevoked(206) = false" |
| 4 | phát lại sau 10 phút, root chưa đổi | chặn, cùng tên | `logs/04:5` | `e-chain-stale.txt:1` "ownership: REVERT StaleTimestamp" |
| 5 | cơ quan cấp giả cùng tên | chặn (tab Issuer audit) | `logs/35:91` | chỉ có test |
| 6 | sửa receipt | chặn: circuit dừng ở dòng 76 (`merkle.root === merkleRoot`) | `logs/36:2-7` | `f-tamper.txt:10` "FAIL  record matches the certified leaf" |
| 7 | sửa bản ghi trong CSDL | sửa thô: chặn; có tính toán: **không chặn** (2.4) | `logs/20` đến `logs/24` | chưa có |
| 8 | root sai trong nháp | phát hiện **sau khi** đã lên chain | `logs/22` | chưa có |
| 9 | chối một lần publish | event ghi ví ký | `logs/14` | event |
| 10 | quét API mở | năm trường; 60 × 200, 10 × 429 | `logs/11`, `logs/37:2-3` | `n-throttle.txt:1-2` |
| 11 | tắt registry server | không có proof mới; kiểm vẫn chạy | `logs/09:1-80` | chưa có |
| 12 | node RPC không trả lời | **trang vẫn chấp nhận** (2.1) | `logs/05:3-10` | chưa có |
| 13 | chi nhánh ngoài địa bàn | chặn, 403 `OutsideOfficeArea`; nhưng **đọc** được hồ sơ địa bàn khác | `logs/12:6-20` | test |
| 14 | ví không có quyền | `AccessControlUnauthorizedAccount` | `logs/30:10-11` | test |
| 15 | thu hồi hai lần | API 409 (không có tên lý do), contract `AlreadyRevoked` | `logs/30:6,8` | test |

Test chạy riêng từng cái, tất cả xanh, tên đầy đủ trong `scripts/50-tests.sh`, kết quả trong `logs/40-tests.txt`. Tên dùng để dẫn:

- `issuer-chain.test.ts`: "fails a certificate from a look-alike root with the same name — only the signature tells"
- `office-scope.spec.ts`: "rejects a branch on another area with OutsideOfficeArea and the propertyId"
- `RootRegistry.test.ts`: "rejects callers without STATE_AUTHORITY_ROLE (admin included)"
- `RootRegistry.revocation.test.ts`: "rejects revoking the same property twice"
- `changeset.service.spec.ts`: "confirm aborts before writing anything if the reprojected root no longer matches the signed root"

Khi tắt server trước lúc nạp bundle, trang tạo proof báo cả "Could not reach the blockchain" dù chain vẫn chạy (`logs/09:14,42-44`): thông báo sai, không ảnh hưởng an toàn.

## 4. EC6: đối chiếu với `tab:disclosure` và `tab:data-exposure`

**Proof thật (cả ba loại).** Public signals đúng như cột "Revealed". Không thấy trường ẩn, secret, lá hay trường in nào trong file (`logs/10`; ba file trong `proofs/`). Với mã nhỏ như 0 hoặc 2 chỉ kiểm được theo tên trường.

**Contract.** `RootRegistry` phát `RoleGranted`, `RoleRevoked`, `AuthorityRegistered`, `RootPublished`, `PropertyRevoked`; `LandRegistryVerifier` không phát event nào (`logs/14`). Trên chain chỉ có root, số phiên bản, địa chỉ ví, hash tên cơ quan, `propertyId`, mã lý do và hash. Không có dữ liệu cá nhân (NFR-P1).

**Route.** 11 route mở, cộng `/docs` và `/docs-json`. Cả 29 route có khoá trả 401 khi không có khoá; khoá sai cũng 401 (`logs/11:1-15`). `/records` trả đúng năm trường.

Mọi chỗ hai bảng khác thực tế:

1. **Hồ sơ đang mở là thông tin công khai.** `GET /proof/:id/attestation` không cần khoá, trả 409 kèm loại hồ sơ: `"kind":"transfer"` (`logs/33:4`), `"kind":"revocation"` (`logs/15`). Ai cũng biết một thửa sắp bị thu hồi trước khi đợt được publish. Không có hàng nào trong bảng.
2. **Trạng thái thửa** (`IMPORTED`, `ISSUED`, `REVOKED`) là công khai, kể cả thửa đã nhập mà chưa cấp giấy, cùng tổng số thửa và `rootVersion` (`logs/15`, `logs/11:18-24`). Bảng không có hàng này.
3. **Lá không có muối.** Ai cầm bản sao giấy (trường in) thì dò được trường pháp lý ẩn: thửa 210, thử bốn giá trị tình trạng, chỉ `LITIGATED` khớp lá công khai (`logs/13`). "Leaf hash only" đúng nghĩa đen nhưng lá không giấu được trước người đã biết các trường còn lại.
4. `detailHash` của thu hồi cũng không muối: `keccak256(detailText)` (`revocation.service.ts:85`), nên lý do ngắn đoán được. (Đọc code, không chạy thử.)
5. File proof còn mang `circuitType` và xác nhận (`expiresAt`, `signature`), không có trong cột "Revealed" (`logs/10:3`). Không lộ gì thêm về thửa.
6. Lịch sử công khai có cả thời điểm và tx hash của từng sự kiện (`logs/11:26-28`); bảng chỉ ghi "Plot history and lineage".
7. Hàng "Land office" không phân biệt chi nhánh: khoá CN02 đọc được toàn bộ hồ sơ thửa của CN01, 200 (`logs/12:18-20`; `government.controller.ts:136-147` không kiểm địa bàn). Ghi thì bị chặn.
8. "for 7 days": file zip hết hạn chỉ bị xoá ở lần confirm hoặc lần mở danh sách hồ sơ kế tiếp (`changeset.service.ts:469`, `round-archive.service.ts:33`), không theo giờ. (Đọc code.)

## 5. Câu trong Chương 3 cần xem lại

| Dòng `methodology.tex` | Vấn đề |
|---|---|
| 927-928, "the same names for each failure" | sai ở ba ca của mục 2.2 |
| 965, "a proof about it fails in any case" | không đúng nếu thửa bị thu hồi bằng ví bị trộm (`logs/31:18-21`) |
| 1075, 1080, 1093-1097 | các điểm ở mục 4 |
| 1144-1145, "an edited record no longer matches the published root" | đúng tới đợt kế tiếp; sau đó bản ghi sai có thể nằm trong root mới |
| 1161-1163, "no proof is accepted unchecked" | sai với code hiện tại (2.1) |
| 1183-1184, "which only a tree rebuilt from an independent copy … would reveal" | đúng khi cả bản ghi và cây bị sửa. Nếu chỉ sửa root của nháp thì confirm phát hiện, sau khi root đã lên chain |

## 6. Không xác minh được

- Không chạy trên Sepolia. Mục 2.3 trên Sepolia là suy từ khoảng cách 12 giây giữa hai block, chưa đo ở đó.
- Không thao tác cổng cơ quan bằng Metamask: ví được thay bằng `sign:root` hoặc lệnh gọi thẳng; phần "cổng không tính lại root" là đọc code.
- Trang chạy ở `next dev`, không phải bản production.
- Node cục bộ được khởi động lại sáng 19/12 và hai root đầu được publish lại. Vì vậy dòng "publishRoot transaction found on chain" báo FAIL trong `logs/34`, `logs/35` với receipt của đợt 1; không phải lỗi hệ thống. Receipt của đợt sau đó qua hết (`logs/21:36-47`).
- `overview` dùng root đệm nên cảnh báo có thể trễ hơn chain: ngay sau khi publish lại root đúng nó vẫn báo lỗi (`logs/22:20`).

## 7. Chạy lại

`scripts/lib.sh` (biến chung), `01-setup.sh` (CSDL, node, hai đợt đầu), `10-open-routes.sh`, `20-tamper.sh a|b|c|d`, `30-branch-scope.sh`, `40-keys.sh revoked|wallet|walletproof|attester|impostor`, `50-tests.sh`, `60-forged-issuer.sh`; `page.js` lái trang, `attack-cases.ts` dựng proof, `chain-ops.js` gọi contract. Secret và khoá nằm ở scratchpad ngoài repo.
