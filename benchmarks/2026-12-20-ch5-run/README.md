# Lần chạy Sepolia cho Chương 5 (20/12/2026)

Kịch bản: `thesis/notes/ch5-run-sheet.md`. Code: commit `8a9fb62` (nhánh `bench/thesis-evidence`).

## Deploy

Sepolia, chainId 11155111. Tên cơ quan cấp: `So Nong nghiep va Moi truong TP.HCM`
(`instituteHash` `0x606a40d3014538b34e93802e4ab0fa5ed21658b1413955982487f3083cea0a6e`), đổi từ
`So Tai nguyen va Moi truong TP.HCM` trước khi deploy; chứng thư cơ quan cấp lại cùng ngày, Root CA giữ nguyên.

Số block, gas và hash đọc từ receipt qua RPC. Bytecode trên chain khớp bản biên dịch tại commit trên
(`LandRegistryVerifier` chỉ khác ở 341 byte immutable).

| Giao dịch | Địa chỉ | Block | Giờ (UTC) | Gas | Tx |
|---|---|---|---|---|---|
| `RootRegistry` | `0x0129d59266Ee76d66a028725e2deC0D62e5Ab6bA` | 12373324 | 02:05:12 | 4.860.941 | `0x56c7f138476c41e773606ecd3a9f01e47b00de9a0ddaf595de8e36a97f79f332` |
| `Groth16VerifierOwnership` | `0x2Bb75760021974716b91998C58b8e90A6a21881e` | 12373325 | 02:05:24 | 2.737.714 | `0x288e109c878644f86521b268b00aa789deac680591c4d1547cc2276db9ce1373` |
| `Groth16VerifierMortgage` | `0x5A1f62b7aeDcc9a1f455Ed5490c20b071F70BaFE` | 12373326 | 02:05:36 | 2.873.768 | `0x520ad713dbf99e2b3f97d39ecbf34056b43eccd034b80230c192566578f0d5b4` |
| `Groth16VerifierTransfer` | `0x7d522c25744a8135bbdF2a45bB4A29ad0F83F8C0` | 12373327 | 02:05:48 | 3.161.338 | `0xf8c9a4f251057c9aa7e71bad808e5e48d66f073d9e04bdc8a2a868cd21e30574` |
| `LandRegistryVerifier` | `0x65C3323Ee404D6F009d1B1B75E6D26f95F227dc1` | 12373328 | 02:06:00 | 6.981.030 | `0xf02194f47425316242fe0b8eb8fe2d6ad65ab607934062ad4da4ba3bf4e18a15` |
| `registerAuthority` | | 12373329 | 02:06:12 | 243.017 | `0x1d5ded01eb0ed8fc6ae1e89686a1d2e8a291f1c69af192ae52ccad17b4fb445f` |
| `grantRole(ATTESTER_ROLE)` | | 12373330 | 02:06:24 | 133.527 | `0xfe2d07ba53b9be787d3512612146dcdf90fcffc60f032192b6b2259e2366432a` |

Tổng: 20.991.335 gas.

Chuyển quyền admin sang `0x1670542954d7165F5DF4D810a0ea0FE12eC3fFBe` (ví deployer chỉ còn vai state authority, kiểm lại
bằng `hasRole`):

| Giao dịch | Block | Giờ (UTC) | Gas | Tx |
|---|---|---|---|---|
| `grantRole(DEFAULT_ADMIN_ROLE)` | 12373373 | 02:16:00 | 133.143 | `0x6eca6ea10749a123c1e844066106844dd1b889190a1bdaeb7a2557af8e0cf9d2` |
| `renounceRole(DEFAULT_ADMIN_ROLE)` | 12373374 | 02:16:12 | 24.552 | `0x4904e188ec551a7781f50085c37b7355f051ef04098735adc75b65ad36642021` |

Trần thu hồi (`chain:revocation-ceiling:sepolia`, chỉ `estimateGas`): 1.039 thửa/tx, 114.896 gas mỗi thửa, `CAP=989: PASS`.

CSDL: reset và nạp lại danh mục (168 phường/xã, 41 văn phòng), 0 thửa. Back end và front end build lại lúc 09:17 và 09:18
(giờ Việt Nam); cả hai đều trỏ vào `RootRegistry` mới.

Trình duyệt: Microsoft Edge 159 (user agent trong cả bốn file HAR; bản cài trên máy 159.0.4402.72).

## Ba đợt vào sổ

Giờ là giờ của block (UTC). Root, `rootVersion` và người công bố đọc từ sự kiện `RootPublished`.

| Đợt | Nội dung | Giờ | Tx | Block | `rootVersion` | Gas |
|---|---|---|---|---|---|---|
| 1 | cấp 301 tới 310 | 02:34:00 | `0x357ef43f4c28a9fff397017a1b98c7e89d31925e23c8347b2281d09ef731dab4` | 12373459 | 1 | 640.897 (qua `DelegationManager`, xem cuối file) |
| 2 | chuyển nhượng 301 (hồ sơ #1) | 07:58:24 | `0xa30a189fef4613839e1f44085ec8a01cc15fd6115c163f5dc2778d1402a87739` | 12374959 | 2 | 390.131 (qua `DelegationManager`) |
| 3 | thu hồi 301 (lý do 2, cấp sai) | 08:22:00 | `0x11b0896b81d9411469c19726b61136fb084629703a3d5e18676123e082fcfb44` | 12375065 | 3 | 463.017 (qua `DelegationManager`) |

Root v1: `0x16552cd14e3b2a28983e71045e1fb4c9e24f8e6d38ca4e8ca411c81d394c622d`. Sau xác nhận: 10 thửa `ISSUED`, 0 secret còn
trong CSDL, 5 archive (CN01, CN02, CN19, CN20, CN21). `receipt:verify` cho 301 và 306: đạt cả 10 mục.

## Bước 2: UC-6, UC-7 trên thửa 301 (root v1)

Giờ Việt Nam. Thời gian tạo proof là số trang hiện. Cột cuối: gọi lại `LandRegistryVerifier` bằng `eth_call` tại block cách
giờ của proof khoảng 30 giây, 300 giây và 660 giây.

| File | Loại | Tạo lúc | Generated in | Contract: 30 s / 300 s / 660 s |
|---|---|---|---|---|
| `proof-owner-1.json` | ownership | 09:44:15 | 1,1 s | đúng / đúng / `StaleTimestamp` |
| `proof-clean-1.json` | clean title, ngưỡng 5 năm | 09:45:27 | 0,9 s | đúng / đúng / `StaleTimestamp` |
| `proof-np-1a.json` | clean title, ngưỡng 5 năm | 09:54:34 | | đúng / đúng / `StaleTimestamp` |

- Cả ba proof bị `InvalidAttestation` ở block có giờ sớm hơn giờ ký vài giây, đúng như mục 0.2 của kịch bản.
- UC-7 với `proof-owner-1.json`: năm bước đạt, Valid. Có thêm receipt: cơ quan cấp đạt cả bốn mục
  (`uc7-issuer-audit.jpeg`).
- `har-proof.har` (32 request, 09:54:16 tới 09:54:34): secret của 301 xuất hiện 0 lần ở dạng thập phân và hex, trong cả
  request lẫn response. Server chỉ nhận `GET /api/proof/301` và `GET /api/proof/301/attestation`.
- `har-verify.har` (61 request, 09:50:49 tới 09:52:40): 0 request tới `localhost:3001`; 10 `eth_call` tới RPC công khai.
- Ca 1a (`np-1a.png`, chụp trên Edge; `har-proof.har` cho thấy proof cũng tạo trên Edge): `proof-np-1a.json` vẫn Valid sau khoảng 5 phút.
- Giới hạn của ca 1a (`np-1-expired.png`, 10:06): cùng file đó sau khoảng 12 phút bị từ chối ở bước đầu tiên, "Proof has expired".
- `images/ui/verify.png` trong bài cắt từ `uc7-verify-full.png`, chụp bằng DevTools với `proof-owner-2.json` (ownership, tạo lúc 10:13:35).
- `images/ui/proof.png` trong bài là phần "4. Your proof" cắt từ `uc6-clean-title-full.png`.

Root v2: `0x2f44c384c24ebcc86a5134f0b812737bb19d742e52976ad5036889ef4d27c839`. `receipt:verify` cho hồ sơ người mua (301, đợt 2):
đạt cả 10 mục.

## Bước 3: UC-4, gian lận (a) và (b), đợt 2

Giờ Việt Nam; giờ của server lấy từ HAR của quầy.

| Giờ | Việc | Kết quả |
|---|---|---|
| 14:50:13 | người bán tạo ownership proof `proof-seller-before.json` (root v1) | |
| 14:52:06 | CN01 nộp hồ sơ chuyển nhượng, hạn còn lại tối thiểu 2 năm | `POST /api/transfers` 201; proof tạo trong 2,1 s (`uc4-submitted.jpeg`) |
| 14:53:01 | gian lận (a): người bán xin proof mới | bị chặn, "This certificate has a procedure in progress" (`fraud-a.png`) |
| 14:53:44 | ca 1b: kiểm `proof-seller-before.json` | vẫn Valid dù hồ sơ đang mở (`np-1b.png`), 3 phút 31 giây sau khi tạo |
| 14:53:58 | CN01 duyệt | `POST /api/transfers/1/approve` 201 |
| 14:58:24 | đợt 2 lên chain | v2 |
| 15:00:02 | gian lận (b): kiểm lại `proof-seller-before.json` | bước giờ và bước proof đạt, bước root Failed (`fraud-b.png`) |

- Gọi lại `verifyOwnership` với `proof-seller-before.json`: block 12374958 (tuổi proof 467 s) trả đúng; block 12374959, block
  của đợt 2 (491 s) trả `RootMismatch`. Proof còn trong hạn 600 giây nên lý do từ chối là root, không phải giờ.
- HAR của quầy (187 request, 14:47:37 tới 15:00:30): secret của người bán 0 lần, cả request lẫn response. Secret của người mua
  đúng hai chỗ: response của `POST /api/transfers/preview` và request của `POST /api/transfers`. File để ngoài repo
  (`D:\ch5-bundles\`) vì có khoá chi nhánh và secret của người mua.
- `images/ui/counter.png` và `round.png` trong bài cắt từ `uc4-counter-full.png` và `uc3-round-full.png`.

Root v3: `0x12b0c4ed390e9967addbcc8ecea25046cebe3d96e24b878c7890ad20fa1a16e9`.

## Bước 4: người mua chứng minh (root v2)

- `proof-buyer-1.json` (ownership, tạo 15:14:53, commitment của người mua): gọi lại `verifyOwnership` ở block 12375034 (19 s),
  12375040 (115 s) và 12375064 (415 s) đều trả đúng; ở block 12375065 của đợt 3 (427 s) trả `RootMismatch`.
- Trang kiểm báo đạt cả năm bước: tác giả quan sát trực tiếp, không có ảnh (`uc6-buyer-bundle.png` là trang tạo proof).
- Người bán cũ nạp hồ sơ đợt 1: "Certificate is no longer current" (`old-owner.png`).

## Bước 5: UC-5, gian lận (c), đợt 3

- 15:19:59 CN01 đưa thu hồi 301 vào hàng chờ, lý do 2 "Issued in error".
- 15:20:34, khi thu hồi đang mở, trang người dân xin proof: `GET /api/proof/301/attestation` trả **409 `ProcedureOpen`**
  (`har-fraud.har`). Cùng một kiểm tra đã chặn gian lận (a) ở bước 3.
- 15:22:00 đợt 3 lên chain: `RootPublished` v3 và `PropertyRevoked(301, 2, detailHash, 3)`. `isRevoked(301)` đúng,
  `isRevoked(306)` sai. `detailHash` trên chain bằng keccak256 của phần căn cứ trong CSDL.
- 15:22:16 gian lận (c): `GET /api/proof/301` và `/attestation` đều trả **410** (`har-fraud.har`), trang báo "This certificate has
  been revoked" (`fraud-c.png`).
- `har-fraud.har` (69 request, 15:17:41 tới 15:22:16): secret của người bán và người mua đều 0 lần.
- `lookup.png`: cấp (root 1), chuyển nhượng (root 2), thu hồi (root 3); ba tx hash và `detailHash` khớp chain.

## Bước 6: người ngoài đọc chain (EC3)

- `etherscan-events.png` (15:28, không đăng nhập): mười sự kiện mới nhất, gồm ba `RootPublished`, `PropertyRevoked` của 301 và
  `AuthorityRegistered`.
- `outsider-run.txt`: `read-registry-as-outsider.js` đọc qua node công khai không khoá, **33/33** mục đạt. Ba root, một thu hồi và
  neo của cơ quan cấp khớp CSDL; 12 sự kiện của mười thửa (10 cấp, 1 chuyển nhượng, 1 thu hồi) đều trỏ tới root có trên chain.

## Bước 8: hỏng an toàn (EC10)

- Tắt back end (15:38, `failsafe-backend-proof.png`): `GET /api/proof/306/attestation` trả `ERR_CONNECTION_REFUSED`, không có proof mới.
- Kiểm `proof-306.json` (ownership, tạo 15:37:13) trên trang kiểm: năm bước đạt, Valid (`failsafe-backend-verify.png`). Gọi lại contract:
  đúng ở 35 s (block 12375134) và 251 s (block 12375150), `StaleTimestamp` ở 671 s (block 12375182).
- Chặn node RPC: kết luận Inconclusive. Tác giả quan sát trực tiếp, không có ảnh.

## Khác với kịch bản

- Đợt 1 không gọi thẳng `RootRegistry`. Ví deployer đang bật chế độ smart account của MetaMask (EIP-7702, uỷ quyền cho
  `0x63c0c19a282a1b52b07dd5a65b58948a07dae32b`), nên MetaMask gói lời gọi `publishRoot` trong `redeemDelegations` của
  `DelegationManager` `0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3`. Kết quả trên contract không đổi: sự kiện do `RootRegistry`
  phát ra, người công bố là `0xc128Eb26F177BB6a3b4374A715be350887ED7726`. Gas cao hơn: gọi thẳng ước tính 466.361
  (`eth_estimateGas` tại block 12373458). Không dùng 640.897 làm chi phí của `publishRoot`.
- Clean title dùng ngưỡng 5 năm (157.680.000 giây), kịch bản ghi 20 năm.
- Ca 1a dùng clean-title proof `proof-np-1a.json`, kịch bản ghi `proof-owner-1.json` (file đó đã hết hạn lúc chụp).
- HAR của UC-6 lấy từ một lần tạo proof khác sau đó, vì lần đầu chưa mở DevTools.
- Trước đợt 2, ví deployer đã chuyển về tài khoản thường trong MetaMask (`eth_getCode` trả `0x`, kiểm lúc 10:16). Khi ký đợt 2,
  MetaMask tự bật lại smart account trong chính giao dịch đó (giao dịch kiểu 4), nên đợt 2 cũng đi qua `DelegationManager`.
- Hồ sơ chuyển nhượng dùng hạn tối thiểu 2 năm, tài liệu hướng dẫn ghi 20.
- `uc4-counter-full.png` chụp sau đợt 2 (15:01), nên hồ sơ nạp trong ảnh là của người đang giữ giấy, tức người mua ở đợt 2.
- Không có HAR của cửa sổ người dân ở bước 3. Mã 409 `ProcedureOpen` được ghi lại ở bước 5, với thủ tục thu hồi.
- Bước 7 chỉ có một trình duyệt và không có proof chuyển nhượng (xem `timings.md`).
- Bước 8 mục 2 (chặn node RPC) không có ảnh. Bước 8b không chạy.
