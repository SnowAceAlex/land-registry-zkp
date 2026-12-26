# Định dạng dữ liệu trao đổi giữa các bên (bằng chứng cho Ch4, mục "Data Formats and Interface")

Thu thập 17/12/2026 từ code tại HEAD `48621b4` (branch `bench/thesis-evidence`). Chỉ đọc code, không sửa.
Mọi `file:line` tính từ gốc repo `d:\thesis\land-registry-zkp`.

Tóm tắt số trường:

| File | Ai giữ / nhận | Số trường |
|---|---|---|
| `receipt.json` | chủ thửa (chia sẻ được), bên kiểm tra (tab cơ quan) | 10 trường cấp 1; lồng: `merkleProof` 2, `record` 16 (6 trường lá + 10 trường mô tả), `issuer` 3 |
| `secret.json` | chủ thửa (không chia sẻ) | 2 |
| Thư mục mỗi thửa | chủ thửa | 4 tệp: `receipt.json`, `secret.json`, `certificate.pdf`, `README.txt` |
| `manifest.json` (archive đợt) | văn phòng/chi nhánh đất đai | 6 trường cấp 1 + `properties[]` mỗi phần tử 4 trường |
| `proof-<type>-<propertyId>.json` | chủ thửa tạo, bên kiểm tra nhận | 3 trường (`proof`, `publicSignals`, `circuitType`) + `attestation` (2 trường con) với ownership/mortgage |
| Status attestation (EIP-712) | backend ký, đính vào proof | domain 4 trường, struct 4 trường, TTL 600 s |
| CSV nhập liệu | văn phòng trung tâm tải lên | 17 cột, 8 bắt buộc |

---

## 1. `receipt.json`

**Kiểu** khai báo ở `blockchain/shared/receipt.ts`; **bộ dựng** duy nhất là `buildReceipt()` ở
`web-app/backend/src/issuance/receipt.builder.ts:50-83`; file được ghi bằng
`JSON.stringify(receipt, null, 2)` (`web-app/backend/src/issuance/issuance.service.ts:162`).

Cột "Tương ứng IU-SmartCert" lấy theo bảng ánh xạ ở `CODING_ROADMAP.md` §3.1 (dòng 395-409) và D31 (dòng 43),
cùng chú thích ở `receipt.builder.ts:24-28`. Tên bên phía project đã đối chiếu với `receipt.ts`. Bài báo
IU-SmartCert không có trong repo nên tên trường phía SmartCert chưa được đối chiếu với nguồn gốc.

### 1.1 Các trường cấp 1 (đúng thứ tự trong file JSON)

| # | Trường | Kiểu (JSON) | Ý nghĩa | Tương ứng IU-SmartCert | file:line |
|---|---|---|---|---|---|
| 1 | `issuedOn` | string | Thời điểm phát hành, ISO-8601 kèm offset `+07:00` (dayjs `YYYY-MM-DDTHH:mm:ssZ`, múi `Asia/Ho_Chi_Minh`). Một đợt dùng chung một giá trị | giữ nguyên `issuedOn` | `receipt.ts:93`; định dạng `issuance.service.ts:191-194`; múi giờ `blockchain/shared/datetime.ts:16`; một giá trị cho cả đợt `issuance.service.ts:182-188` |
| 2 | `transactionHash` | string | Hash giao dịch công bố root. Lấy từ `ChangeSet.txHash`, là nhãn do frontend gửi lúc confirm, không được kiểm. Rỗng `""` nếu confirm không kèm txHash | giữ nguyên `transactionHash` | `receipt.ts:94`; `round-archive.builder.ts:66`; tùy chọn `government/dto/confirm-draft.dto.ts:23-26` |
| 3 | `contractAddress` | string | Địa chỉ `RootRegistry` (`ROOT_REGISTRY_ADDRESS` hoặc `deployments/<net>.json`) | giữ nguyên `contractAddress` | `receipt.ts:95`; `round-archive.builder.ts:67`; `chain/chain.service.ts:134-136` |
| 4 | `rootVersion` | number | Phiên bản root của đợt công bố, dùng để phát hiện `merkleProof` đã cũ | **thêm mới** (không có trong SmartCert) | `receipt.ts:96`; `receipt.builder.ts:66` |
| 5 | `merkleRoot` | string (số thập phân) | Root Merkle đã chiếu cho đợt (`overlay.root`) | không có trong bảng ánh xạ §3.1, chỉ có trong JSON mẫu (xem mục Lệch) | `receipt.ts:97`; `receipt.builder.ts:67`; `round-archive.builder.ts:65` |
| 6 | `propertyId` | string (số thập phân) | Mã thửa, đồng thời là chỉ số lá trong cây (D41) | `credentialID` → `propertyId` | `receipt.ts:98`; `receipt.builder.ts:68` |
| 7 | `leaf` | string (số thập phân) | Giá trị lá Poseidon của bản ghi (7 đầu vào, xem 1.3) | `components[].hash` → `leaf` | `receipt.ts:99`; `receipt.builder.ts:69` |
| 8 | `merkleProof` | object | Đường Merkle từ lá lên root (xem 1.2) | `components[].proof` → `merkleProof` | `receipt.ts:100`; `receipt.builder.ts:70-73` |
| 9 | `record` | object | 6 trường lá + 10 trường mô tả (xem 1.3) | **thêm mới** | `receipt.ts:101`; `receipt.builder.ts:77-80` |
| 10 | `issuer` | object | Chuỗi danh tính cơ quan phát hành D30 (xem 1.4) | giữ nguyên khối `issuer` | `receipt.ts:102`; `receipt.builder.ts:81` |
| — | (bỏ) | — | — | `components[].mandatory` **bỏ** vì một bản ghi là một lá | `CODING_ROADMAP.md:403` |

### 1.2 `merkleProof` (`ReceiptMerkleProof`)

| Trường | Kiểu | Ý nghĩa | file:line |
|---|---|---|---|
| `siblings` | string[] | Hash anh em ở từng mức, **từ dưới lên**, mỗi phần tử là số thập phân | `receipt.ts:37`; thứ tự `blockchain/shared/types.ts:164-165`; chuyển sang string `receipt.builder.ts:71` |
| `pathIndices` | number[] | Hướng ở từng mức: `0` = nút hiện tại là con trái, `1` = con phải | `receipt.ts:38`; `types.ts:167-172`; `receipt.builder.ts:72` |

**Độ dài: đúng `TREE_DEPTH = 24`** (`blockchain/shared/treeDimensions.ts:43`). `buildReceipt` ném lỗi nếu
khác 24 (`receipt.builder.ts:55-60`). Các độ sâu cũ còn trong tay người dân: `RETIRED_TREE_DEPTHS = [20]`
(`treeDimensions.ts:57`). Phía trình duyệt phân biệt `depth-retired` (độ sâu cũ, bundle thật) với
`depth-mismatch` (`web-app/frontend/src/features/resident/proof/lib/bundle-integrity.ts:83-89`).

### 1.3 `record` (`ReceiptRecord`): trường lá và trường mô tả

Thứ tự khóa thực tế trong file: **6 trường lá trước, 10 trường mô tả sau**. Lý do là spread
`{...serializeLURRecord(record), ...toReceiptDescriptiveFields(property)}` ở `receipt.builder.ts:77-80`.
Khai báo TypeScript thì ngược lại: `ReceiptRecord extends ReceiptDescriptiveFields` (`receipt.ts:82`), nhưng
khai báo này không quyết định thứ tự JSON. Đã kiểm thứ tự trên một file mẫu cục bộ
`blockchain/bundles/b1/receipt.json` (gitignored, phát hành ngày 09/09/2026).

**a) 6 trường lá** (`serializeLURRecord`, `web-app/backend/src/records/record.mapper.ts:136-145`)

| Trường | Kiểu (JSON) | Ý nghĩa | Vị trí trong lá | file:line |
|---|---|---|---|---|
| `propertyId` | string | Mã thửa | 1 | `receipt.ts:84` |
| `ownerCommitment` | string | `Poseidon([ownerSecret])`, cam kết công khai của chủ thửa | 2 | `receipt.ts:85`; `types.ts:73-78` |
| `useType` | number | 0 RESIDENTIAL, 1 AGRICULTURAL, 2 COMMERCIAL, 3 INDUSTRIAL, 4 FORESTRY | 3 | `receipt.ts:86`; `types.ts:29-35` |
| `validityPeriod` | string | Ngày hết hạn (Unix giây); `"0"` = PERPETUAL (D5) | 4 | `receipt.ts:87`; `types.ts:83-88` |
| `encumbranceStatus` | number | 0 FREE, 1 MORTGAGED, 2 LITIGATED, 3 RESTRICTED | 5 | `receipt.ts:88`; `types.ts:40-45` |
| `tenureType` | number | 0 PERPETUAL, 1 FIXED_TERM, 2 PROJECT_LEASEHOLD | 6 | `receipt.ts:89`; `types.ts:53-57` |

Thứ tự hash của lá: `LEAF_FIELD_ORDER = [propertyId, ownerCommitment, useType, validityPeriod,
encumbranceStatus, tenureType, offchainHash]` (`blockchain/shared/leafFields.ts:90-98`). Trường thứ 7 là
`offchainHash`.

**b) 10 trường mô tả** (in trên giấy chứng nhận và đi vào `offchainHash`)

`toReceiptDescriptiveFields` ở `record.mapper.ts:112-128`. Thứ tự hash là `OFFCHAIN_METADATA_FIELDS`
(`blockchain/shared/offchainMetadata.ts:54-65`), trùng với thứ tự trong file.

| Trường | Kiểu (JSON) | Ý nghĩa | file:line |
|---|---|---|---|
| `landUseCode` | string | Mã mục đích sử dụng đất (Phụ lục II TT 08/2024) | `receipt.ts:62` |
| `landUserType` | string \| null | Đối tượng sử dụng đất; `null` = cá nhân | `receipt.ts:63-64`; giá trị hợp lệ `CNV, CDS, TKT, TCN, TSN` ở `web-app/backend/src/land-law/land-use-code.map.ts:11-22` |
| `certificateSerial` | string | Số phát hành GCN | `receipt.ts:65` |
| `bookEntryNumber` | string | Số vào sổ cấp GCN | `receipt.ts:66` |
| `mapSheetNumber` | string \| null | Số tờ bản đồ | `receipt.ts:67-68` |
| `landOrigin` | string \| null | Nguồn gốc sử dụng đất | `receipt.ts:69-70` |
| `address` | string | Địa chỉ thửa | `receipt.ts:71` |
| `area` | number | Diện tích m² dạng số JSON. Khi hash thì đổi sang chuỗi 2 chữ số thập phân | `receipt.ts:72-76`; đổi kiểu `receipt.ts:133`; Decimal→number `record.mapper.ts:121-124` |
| `issuingAuthority` | string | Cơ quan cấp | `receipt.ts:77` |
| `issueDate` | string | Ngày cấp, ISO `YYYY-MM-DD` | `receipt.ts:78-79`; `record.mapper.ts:126` |

Cách tính `offchainHash`: chuỗi chuẩn hóa là bộ giá trị có tiền tố độ dài, ghép bằng `|`, giá trị null ghi
thành `' '`, chuẩn hóa NFC (`offchainMetadata.ts:77-84`). Sau đó lấy SHA-256 rồi mod modulus BN254
(`offchainMetadata.ts:97-108`; bản WebCrypto ở `offchainMetadata.ts:114-122`).

**`offchainHash` không có trong `receipt.json`.** `serializeLURRecord` chỉ xuất 6 trường lá
(`record.mapper.ts:136-145`). Bên đọc tự tính lại `offchainHash` từ 10 trường mô tả qua
`receiptToLURRecord()` / `receiptToLURRecordAsync()` (`receipt.ts:151-176`), sau đó tính lại lá và so với
`receipt.leaf` (`bundle-integrity.ts:72-75`).

### 1.4 `issuer` (`IssuerBlock`)

Dựng bởi `IssuerService.buildIssuerBlock()` ở `web-app/backend/src/issuance/issuer.service.ts:82-89`.

| Trường | Kiểu | Ý nghĩa | Tương ứng IU-SmartCert | file:line |
|---|---|---|---|---|
| `ethereumAccount` | string | Địa chỉ authority dạng EIP-55, lấy từ `deployment.authority.address` | giữ nguyên `issuer.ethereumAccount` | `receipt.ts:47`; `issuer.service.ts:84`; `chain.service.ts:130-132` |
| `ethereumAccountSignature` | string (base64) | Chữ ký RSASSA-PKCS1-v1_5 + SHA-256 trên byte UTF-8 của **chuỗi** địa chỉ EIP-55, ký bằng khóa X.509 của cơ quan | giữ nguyên `issuer.ethereumAccountSignature` | `receipt.ts:48`; `blockchain/shared/issuerIdentity.ts:20-23, 43-45, 193-199`; `issuer.service.ts:77-79` |
| `IssuerCertificateChain` | string (PEM) | Nội dung `certs/issuer.cert.pem`. Chữ I viết hoa là tên kế thừa từ SmartCert | giữ nguyên `issuer.IssuerCertificateChain` | `receipt.ts:49-50`; `issuer.service.ts:56, 87` |

Ghi chú: file PEM cục bộ chỉ có **1** chứng chỉ (`grep -c "BEGIN CERTIFICATE"` trả về 1), là chứng chỉ của
cơ quan phát hành. Root CA được ghim riêng (D78, `readTrustedRootPem`, `issuer.service.ts:98-121`) và không
nằm trong receipt.

---

## 2. Đối chiếu IU-SmartCert (D31, §3.1) với code

| SmartCert (theo roadmap) | Project (theo roadmap) | Code (`receipt.ts`) | Khớp? |
|---|---|---|---|
| `issuedOn` | `issuedOn` | `issuedOn` (`:93`) | khớp |
| `transactionHash` | `transactionHash` | `transactionHash` (`:94`) | khớp tên. Roadmap ghi "tx của `publishRoot()`", còn code chỉ nhận nhãn tùy chọn, không kiểm |
| `contractAddress` | `contractAddress` | `contractAddress` (`:95`) | khớp |
| `credentialID` | `propertyId` | `propertyId` (`:98`) | khớp |
| `components[].proof` | `merkleProof {siblings[20], pathIndices[20]}` | `merkleProof {siblings, pathIndices}` độ dài **24** (`:36-39`, `treeDimensions.ts:43`) | **lệch độ dài** |
| `components[].hash` | `leaf` = "Poseidon(6 field)" | `leaf` = Poseidon **7** đầu vào (`leafFields.ts:90-98`) | **lệch mô tả** |
| `components[].mandatory` | bỏ | không có | khớp |
| `issuer.ethereumAccount` | giữ | `:47` | khớp |
| `issuer.ethereumAccountSignature` | giữ | `:48` | khớp |
| `issuer.IssuerCertificateChain` | giữ, PEM | `:50` | khớp (chữ I hoa) |
| — | `rootVersion` (mới) | `:96` | khớp |
| — | `record` (mới, "6 field + metadata") | `:101`, 16 trường | khớp về ý; JSON mẫu §3.1 thiếu 3 trường mô tả |
| — | `ownerSecret` (mới, chỉ ở secret.json) | `OwnerSecretFile.ownerSecret` (`:111`) | khớp |
| (không nêu) | `merkleRoot` (chỉ có trong JSON mẫu §3.1) | `:97` | bảng ánh xạ và D31 đều không nhắc |

---

## 3. `secret.json` (`OwnerSecretFile`)

| Trường | Kiểu | Ý nghĩa | file:line |
|---|---|---|---|
| `propertyId` | string (số thập phân) | Mã thửa; trình duyệt kiểm tra trùng với `receipt.propertyId` | `receipt.ts:110`; kiểm tra `web-app/frontend/src/lib/bundle.ts:110-116` |
| `ownerSecret` | string (số thập phân) | Bí mật của chủ thửa, 31 byte ngẫu nhiên (248 bit, nhỏ hơn modulus BN254) | `receipt.ts:111`; sinh ở `issuance.service.ts:67-69` |

- Bộ dựng: `buildSecretFile()` ở `receipt.builder.ts:85-90`. Tệp được ghi vào thư mục thửa với tên
  `secret.json` (`issuance.service.ts:120-127`).
- Nguồn của secret:
  - Cấp mới: sinh lúc tạo yêu cầu cấp và lưu ở `IssuanceRequest.ownerSecret`
    (`web-app/backend/src/issuance/issuance-request.service.ts:57-63`).
  - Chuyển nhượng: là `TransferRequest.newOwnerSecret` (D77).
  - Cả hai được xóa (`null`) trong cùng transaction confirm ghi archive
    (`web-app/backend/src/government/changeset.service.ts:582, 600`).
- Sau confirm, bản duy nhất ở máy chủ nằm trong `ChangeSetArchive.zip`, lưu tối đa 7 ngày (mục 5).
- Trình duyệt chỉ kiểm hình dạng: `ownerSecret` là chuỗi số thập phân (`bundle.ts:78-86`). Sau đó kiểm
  `Poseidon(ownerSecret) == record.ownerCommitment` (`bundle-integrity.ts:77-78`).

---

## 4. Bộ hồ sơ từng thửa và giấy chứng nhận PDF

### 4.1 Các tệp trong mỗi thửa

`IssuanceService.buildBundleFiles()` ở `web-app/backend/src/issuance/issuance.service.ts:102-132` trả về 4
tệp theo thứ tự:

| # | Tên tệp | Nội dung | file:line |
|---|---|---|---|
| 1 | `receipt.json` | mục 1, JSON thụt lề 2 | `issuance.service.ts:162` |
| 2 | `secret.json` | mục 3, JSON thụt lề 2 | `issuance.service.ts:120-127` |
| 3 | `certificate.pdf` | mục 4.2 | `issuance.service.ts:163` |
| 4 | `README.txt` | hằng `OWNER_README` | `issuance.service.ts:129, 196-219` |

Nội dung `README.txt` (`issuance.service.ts:196-219`):
- Tiêu đề "BỘ HỒ SƠ QUYỀN SỬ DỤNG ĐẤT (BẢN ĐIỆN TỬ)".
- Câu "Bộ hồ sơ này gồm 3 tệp", rồi giải thích từng tệp:
  - `receipt.json` chia sẻ được, dùng để nạp vào cổng tạo bằng chứng ZK.
  - `secret.json` tuyệt đối không chia sẻ; ai cầm tệp này có thể tạo bằng chứng và ký chuyển nhượng thay
    chủ; "Hệ thống KHÔNG lưu bản sao".
  - `certificate.pdf` là bản in kèm QR.
- Mục "LƯU Ý VỀ TÍNH MỚI CỦA BẰNG CHỨNG MERKLE": `merkleProof` cũ đi sau mỗi lần chuyển nhượng, cổng tự lấy
  bằng chứng mới, và `rootVersion` là dấu hiệu để đối chiếu.

Đóng gói ZIP: `archiver` với zlib mức 9, làm hoàn toàn trong bộ nhớ. Nếu archiver báo `warning` thì cả lô
thất bại (`web-app/backend/src/issuance/zip.service.ts:17-38`). Hiện tại bốn tệp chỉ được phát qua archive
đợt (mục 5). Hàm đóng ZIP từng thửa `buildBundle()`/`buildBundles()` vẫn còn
(`issuance.service.ts:82-93, 167-180`).

### 4.2 `certificate.pdf` (`PdfService.renderCertificate`, `web-app/backend/src/issuance/pdf.service.ts:50-118`)

- Trang: A4 dọc 595,28 × 841,89 pt, lề 56 pt (`pdf.service.ts:36-39`).
- Nguồn dữ liệu: chỉ đọc từ object `receipt`, nên PDF và `receipt.json` không thể khác nhau
  (`pdf.service.ts:44-45`).
- Thư viện: `pdf-lib` + `@pdf-lib/fontkit` + `qrcode` (`pdf.service.ts:3-5`).

| Phần | Nội dung | file:line |
|---|---|---|
| Đầu trang | "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", "Độc lập - Tự do - Hạnh phúc", tên GCN in trên 2 dòng, "Số phát hành: `certificateSerial`", kẻ ngang | `pdf.service.ts:120-149` |
| I. THÔNG TIN NGƯỜI SỬ DỤNG ĐẤT | "Mã định danh chủ sử dụng" = `ownerCommitment` rút gọn (12 ký tự đầu…8 ký tự cuối) | `pdf.service.ts:61-64, 234-236` |
| II. THÔNG TIN THỬA ĐẤT | 12 dòng: số hiệu thửa (`propertyId`), số tờ bản đồ, số vào sổ, địa chỉ, diện tích (`vi-VN` + m²), mục đích (`landUseCode — nhãn`), hình thức sử dụng, thời hạn ("Lâu dài" hoặc "Đến ngày …"), nguồn gốc, tình trạng pháp lý, cơ quan cấp, ngày cấp (DD/MM/YYYY). Thứ tự theo mẫu TT 10/2024 | `pdf.service.ts:66-88, 238-245, 264-267` |
| Ghi chú gia hạn (tùy điều kiện) | Đất FIXED_TERM của cá nhân: dòng trích Điều 172 khoản 1 điểm a | `pdf.service.ts:90-103, 252-262` |
| III. NEO TRÊN BLOCKCHAIN | Hợp đồng RootRegistry, phiên bản gốc Merkle, Merkle root (rút gọn), giao dịch công bố (rút gọn), cơ quan phát hành (`issuer.ethereumAccount`) | `pdf.service.ts:105-112` |
| Mã QR | Ảnh PNG rộng 320 px, in 110 × 110 pt, kèm 2 dòng chú thích | `pdf.service.ts:178-213` |
| Chân trang | "Phát hành lúc `issuedOn` • Bản điện tử này chỉ có giá trị khi đối chiếu được với gốc Merkle on-chain." | `pdf.service.ts:215-220` |

PDF **không** in `landUserType`, `leaf` và `merkleProof`.

**QR mã hóa gì**
- Sepolia: chuỗi `https://sepolia.etherscan.io/tx/<transactionHash>`, chú thích "Liên kết Etherscan".
  Tiền tố lấy từ `ChainService.explorerTxUrlPrefix`, chỉ có giá trị khi `network === 'sepolia'`
  (`chain.service.ts:163-166`). URL được ghép ở `issuance.service.ts:155-157`, tiền tố truyền vào ở
  `round-archive.builder.ts:68`.
- Mạng cục bộ: JSON `{"contract": contractAddress, "rootVersion": …, "merkleRoot": …}`, chú thích
  "Tham chiếu gốc (mạng cục bộ)" (`pdf.service.ts:186-192, 206`).

**Font và lý do chọn**
- Font: DejaVu Sans (thường và đậm), nhúng dạng subset qua fontkit, lấy từ gói npm `dejavu-fonts-ttf`
  (`pdf.service.ts:54-55, 228-232`).
- Lý do: Helvetica dựng sẵn của pdf-lib dùng mã WinAnsi, gặp dấu tiếng Việt U+1EA0–1EF9 là ném lỗi
  (`pdf.service.ts:17-20`; quyết định ở D34(a), `CODING_ROADMAP.md:45`).

---

## 5. Archive đợt công bố (mỗi văn phòng một ZIP)

- **Một ZIP cho mỗi văn phòng trong mỗi đợt.**
  - `RoundArchiveBuilder.build()` gom các thửa theo `property.landOfficeId`. Thửa chưa có văn phòng thuộc về
    `HQ` (`web-app/backend/src/government/round-archive.builder.ts:71-96, 114-119`).
  - Mỗi văn phòng gọi `ArchiveService.buildRound()` một lần (`round-archive.builder.ts:98-110`).
  - Ràng buộc DB: `@@unique([changeSetId, officeId])` (`web-app/backend/prisma/schema.prisma:339`).
- **Danh sách thửa**: các thửa cấp mới (`kind: 'issued'`) trước, các thửa chuyển nhượng
  (`kind: 'transferred'`) sau (`round-archive.builder.ts:46-59`). Đợt chỉ có thu hồi thì không sinh archive
  (`round-archive.builder.ts:60`; `changeset.service.ts:546-551`).
- **Tên tệp**: `round-<roundId>-<officeCode>.zip` (`web-app/backend/src/issuance/archive.service.ts:26-27`).
  Gửi về với `Content-Type: application/zip` (`web-app/backend/src/government/government.controller.ts:340-348`).
- **Cấu trúc thư mục** (`archive.service.ts:64-73`):
  ```
  round-<id>-<officeCode>.zip
  ├── <propertyId>/receipt.json
  ├── <propertyId>/secret.json
  ├── <propertyId>/certificate.pdf
  ├── <propertyId>/README.txt
  ├── …                      (mỗi thửa một thư mục)
  └── manifest.json          (ghi cuối)
  ```

### 5.1 `manifest.json` (`archive.service.ts:40-63`)

| Trường | Kiểu | Ý nghĩa | file:line |
|---|---|---|---|
| `kind` | `"round"` | Loại archive (cấp 1) | `archive.service.ts:43` |
| `roundId` | number | id của `ChangeSet` | `archive.service.ts:44` |
| `officeCode` | string | Mã văn phòng (HQ, CS2, CS3, CN01…) | `archive.service.ts:45` |
| `rootVersion` | number | Phiên bản root của đợt | `archive.service.ts:46` |
| `txHash` | string \| null | Nhãn txHash; `null` nếu confirm không gửi | `archive.service.ts:47` |
| `publishedAt` | string (ISO UTC) | Thời điểm confirm (`decidedAt`) | `archive.service.ts:48`; `changeset.service.ts:543, 560` |
| `properties[]` | array | Mỗi thửa một phần tử, gồm 4 trường dưới đây | `archive.service.ts:57-62` |
| `properties[].propertyId` | string | Mã thửa (trùng tên thư mục) | `archive.service.ts:58` |
| `properties[].certificateSerial` | string | Số phát hành GCN | `archive.service.ts:59` |
| `properties[].leaf` | string | Lá mới sau đợt | `archive.service.ts:60`; `round-archive.builder.ts:91` |
| `properties[].kind` | `"issued"` \| `"transferred"` | Cấp mới hay chuyển nhượng | `archive.service.ts:12, 61` |

Có hai trường `kind` khác nhau:
- `kind` ở cấp 1 luôn là `"round"`, cho biết đây là archive của một đợt.
- `properties[].kind` phân biệt thửa cấp mới (`issued`) với thửa chuyển nhượng (`transferred`).

### 5.2 Vòng đời

- **TTL**: `ARCHIVE_TTL_DAYS = 7` (`archive.service.ts:5-6`).
  `expiresAt = decidedAt + 7 ngày` (`changeset.service.ts:544`), ghi cùng transaction confirm
  (`changeset.service.ts:659-669`).
- **Xóa bản trên máy chủ**: `purgeExpired()` đặt `zip = null` và giữ lại dòng
  (`round-archive.service.ts:37-44`). Hàm này chạy ở đầu mỗi lần `confirm()`
  (`changeset.service.ts:467-472`) và mỗi lần liệt kê archive (`round-archive.service.ts:32-35`), không chạy
  theo lịch. Bản đã tải về máy thì không bao giờ hết hạn (`archive.service.ts:32`).
- **Tải về**: `GET /api/government/changesets/:id/archives/:officeCode`
  (`government.controller.ts:325-349`).
  - Chi nhánh tải phần của văn phòng khác bị 403 `OutsideOfficeArea` (`round-archive.service.ts:72-79`).
  - Archive đã hết hạn trả 410 Gone và bị xóa zip ngay (`round-archive.service.ts:88-99`).
- **Ghi lần tải đầu**: `firstDownloadedAt` và `firstDownloadedByOfficeId` chỉ ghi một lần nhờ
  `updateMany where firstDownloadedAt: null` (`round-archive.service.ts:104-110`). Các trường này khai báo ở
  `schema.prisma:333-334`.
- **Ghi nhận hết hạn (D92)**: `POST /api/government/changesets/:id/archives/acknowledge-expiry`, chỉ văn
  phòng trung tâm được gọi (`government.controller.ts:351-365`). Với các archive chưa ai tải và đã hết hạn,
  lệnh này đặt `zip = null`, `expiryAcknowledgedAt`, `expiryAcknowledgedByOfficeId` rồi trả
  `{ acknowledged: n }` (`round-archive.service.ts:46-64`; `schema.prisma:335-337`).
- **Liệt kê**: `GET …/changesets/:id/archives` và `GET /api/government/archives` chỉ trả tóm tắt, không có
  byte zip (`government.controller.ts:313-323, 367-375`). Các trường tóm tắt được map ở
  `round-archive.service.ts:132-146`.

---

## 6. `proof.json` do cổng công dân tạo

**Ghi file**:
- Tên tệp `proof-<type>-<propertyId>.json`, `type ∈ {ownership, mortgage}`
  (`web-app/frontend/src/features/resident/proof/lib/owner-witness.ts:38, 99-102`).
- Ghi bằng `downloadJson` = `JSON.stringify(value, null, 2)` (`web-app/frontend/src/lib/download.ts:22-27`),
  gọi ở `features/resident/proof/components/proof-result.tsx:102`.
- Object được ghi là `{...generated.pkg, attestation: {expiresAt, signature}}`
  (`features/resident/proof/components/proof-workbench.tsx:232-239`). Trong đó `generated.pkg` =
  `{proof, publicSignals, circuitType}` (`blockchain/shared/zkpHelper.ts:78-83`).
- Thứ tự khóa trong file: `proof`, `publicSignals`, `circuitType`, `attestation`.

| Trường | Kiểu | Ý nghĩa | file:line |
|---|---|---|---|
| `proof` | object | Proof Groth16 do snarkjs xuất | `types.ts:126-132`; `zkpHelper.ts:80` |
| `proof.pi_a` | [string, string, string] | Điểm G1 (tọa độ thứ 3 là dấu xạ ảnh) | `types.ts:127`; kiểm tra `proof-file.ts:72-80` |
| `proof.pi_b` | 3 × [string, string] | Điểm G2 | `types.ts:128`; kiểm tra `proof-file.ts:81-87` |
| `proof.pi_c` | [string, string, string] | Điểm G1 | `types.ts:129` |
| `proof.protocol` | `"groth16"` | Giao thức | `types.ts:130` (snarkjs 0.7.6 gán ở `src/groth16_prove.js:134`) |
| `proof.curve` | string | `"bn128"` (tên curve của ffjavascript) | `types.ts:131` (snarkjs `src/groth16_prove.js:135`) |
| `publicSignals` | string[] | Tín hiệu công khai, số thập phân. Độ dài: **ownership 4**, **mortgage 5**, **transfer 7** | `types.ts:138`; thứ tự `blockchain/shared/circuitInputs.ts:41-59` |
| `circuitType` | `"ownership"` \| `"mortgage"` \| `"transfer"` | Loại circuit; có thể bỏ trống khi đọc | `types.ts:147`; `proof-file.ts:15-18` |
| `attestation` | object (tùy chọn) | Status attestation D82; **chỉ ownership/mortgage** | `types.ts:148-149`; `blockchain/shared/statusAttestation.ts:29-35` |
| `attestation.expiresAt` | string (Unix giây, thập phân) | Thời điểm hết hạn | `statusAttestation.ts:31-32` |
| `attestation.signature` | string (`0x` + 130 hex) | Chữ ký ECDSA 65 byte | `statusAttestation.ts:33-34`; regex `proof-file.ts:45` |

Thứ tự `publicSignals` (`circuitInputs.ts:41-59`):
- ownership: `merkleRoot, propertyId, ownerCommitment, currentTimestamp`.
- mortgage: thêm `minRequiredRemainingTerm` ở cuối.
- transfer: `oldMerkleRoot, newMerkleRoot, propertyId, oldOwnerCommitment, newOwnerCommitment, currentTimestamp, minRequiredRemainingTerm`.

**Không có trường nào khác.** File không có `version`, `propertyId`, `createdAt`.
- `propertyId` chỉ có trong tên tệp và ở `publicSignals[1]`.
- Thời điểm tạo proof chỉ có dưới dạng tín hiệu công khai `currentTimestamp`.
- Cổng công dân chỉ tạo ownership/mortgage (`OwnerProofType`, `owner-witness.ts:38`). Proof transfer được
  tạo ở quầy chuyển nhượng.

**Cách trang kiểm tra (`/resident/verify`) đọc file**
- Gọi `parseProofFile` (`features/resident/verify/components/verify-workbench.tsx:242`) → `assertProofPackage`
  (`web-app/frontend/src/lib/proof-file.ts:155-180`).
- Các quy tắc:
  1. Nội dung phải là JSON hợp lệ (`invalid-json`) và là object (`invalid-shape`) (`proof-file.ts:156-158, 172-178`).
  2. `pi_a`/`pi_c` mỗi trường đúng 3 chuỗi thập phân; `pi_b` đúng 3 cặp chuỗi thập phân. Không chấp nhận
     dạng hex (`proof-file.ts:44, 60-89`).
  3. `publicSignals` là mảng không rỗng, toàn chuỗi thập phân (`proof-file.ts:91-99`).
  4. Loại circuit **suy ra từ số tín hiệu** (4/5/7). Số tín hiệu khác thì báo `unknown-circuit`. Nếu
     `circuitType` có ghi mà mâu thuẫn với số tín hiệu thì báo `circuit-mismatch`, coi là file đã bị sửa
     (`proof-file.ts:101-125`; `circuitInputs.ts:106-125`).
  5. `attestation` chỉ đọc khi circuit không phải transfer. Nếu có thì phải đúng dạng
     `{expiresAt: thập phân, signature: 65 byte hex}`. Nếu thiếu thì không coi là lỗi hình dạng; pipeline sẽ
     báo `InvalidAttestation` (`proof-file.ts:127-146, 163-164`).
  6. Khóa thừa được bỏ qua, ví dụ `onChain` trong body verify do script ghi (`proof-file.ts:148-154`).
- Sau khi đọc xong, chạy 5 kiểm tra theo thứ tự `freshness → cryptographic → rootMatchesChain →
  statusAttested → onChain` (`features/resident/verify/lib/proof-pipeline.ts:2-21, 31-40`). Proof transfer
  có `statusAttested` ở trạng thái `skipped`.
- Tab "cơ quan" nhận thêm `receipt.json`.
  - Chỉ kiểm `contractAddress`, `propertyId` và đủ 3 trường của `issuer`
    (`features/resident/verify/lib/receipt-file.ts:31-55`).
  - `receipt.propertyId` phải bằng tín hiệu `propertyId` của proof, nếu không thì báo `property-mismatch`
    (`receipt-file.ts:58-76`; gọi ở `verify-workbench.tsx:245-251`).

---

## 7. Status attestation (EIP-712), `blockchain/shared/statusAttestation.ts`

| Thành phần | Giá trị | file:line |
|---|---|---|
| Domain `name` | `"LandRegistryVerifier"` | `statusAttestation.ts:44`; contract `EIP712("LandRegistryVerifier", "1")` ở `blockchain/contracts/LandRegistryVerifier.sol:113` |
| Domain `version` | `"1"` | `statusAttestation.ts:45` |
| Domain `chainId` | `BigInt(chainId)` của deployment | `statusAttestation.ts:46`; backend truyền `this.chain.chainId` ở `web-app/backend/src/proof/attestation.service.ts:82` |
| Domain `verifyingContract` | địa chỉ **`LandRegistryVerifier`** (không phải RootRegistry) | `statusAttestation.ts:47`; `attestation.service.ts:81` |
| Kiểu chính | `StatusAttestation` | `statusAttestation.ts:13-14, 59` |
| Trường 1 | `propertyId: uint256` | `statusAttestation.ts:15` |
| Trường 2 | `ownerCommitment: uint256` | `statusAttestation.ts:16` |
| Trường 3 | `merkleRoot: uint256` | `statusAttestation.ts:17` |
| Trường 4 | `expiresAt: uint64` | `statusAttestation.ts:18` |
| Typehash trên contract | `"StatusAttestation(uint256 propertyId,uint256 ownerCommitment,uint256 merkleRoot,uint64 expiresAt)"` | `LandRegistryVerifier.sol:69-71` |
| TTL | `ATTESTATION_TTL_SECONDS = 600` | `statusAttestation.ts:8-9`; contract `LandRegistryVerifier.sol:65-67, 266` |
| Vai trò người ký | `ATTESTER_ROLE` | `statusAttestation.ts:11`; contract kiểm `LandRegistryVerifier.sol:273` |

- **Dựng lại thông điệp từ proof**: `merkleRoot = publicSignals[0]`, `propertyId = publicSignals[1]`,
  `ownerCommitment = publicSignals[2]`. Chỉ áp dụng cho ownership/mortgage (`statusAttestation.ts:37-40, 65-81`).
- **Backend ký**: `AttestationService.sign()` lấy `ownerCommitment` từ DB, `latestRoot` từ chain,
  `expiresAt = now + 600`, rồi ký bằng `ethers.Wallet.signTypedData`. Response HTTP có 8 trường: `propertyId`,
  `ownerCommitment`, `merkleRoot`, `expiresAt`, `signature`, `attester`, `chainId`, `verifyingContract`
  (`attestation.service.ts:75-100`). Chỉ `expiresAt` và `signature` được đính vào `proof.json`.
- **Contract kiểm**: ném `AttestationExpired` nếu `block.timestamp > expiresAt`; ném `InvalidAttestation` nếu
  `expiresAt > block.timestamp + 600`, nếu chữ ký hỏng, hoặc nếu người ký không có `ATTESTER_ROLE`
  (`LandRegistryVerifier.sol:265-273`).

---

## 8. Các định dạng trao đổi khác

### 8.1 CSV nhập liệu (UC nhập dữ liệu, chỉ văn phòng trung tâm)

- **Gửi lên**: `POST /api/government/import`, dạng multipart, trường `file`. Thêm `?dryRun=true` để chỉ kiểm
  mà không ghi (`government.controller.ts:149-187`).
- **Phân tích**:
  - Dùng `papaparse` với `header: true`, nên cột đọc **theo tên header, không theo vị trí**.
  - Header và giá trị được `trim`; dòng rỗng bị bỏ (`web-app/backend/src/import/import.service.ts:85-90`).
  - Số dòng báo lỗi = chỉ số + 2 (`import.service.ts:106-108`).
- **Danh sách cột chuẩn**: `IMPORT_COLUMNS` (`web-app/backend/src/import/csv-row.ts:59-77`). Thứ tự này trùng
  header của file mẫu `blockchain/fixtures/demoImport2.csv:1`.

| # | Cột | Bắt buộc | Định dạng / ý nghĩa | file:line |
|---|---|---|---|---|
| 1 | `propertyId` | có | Số nguyên thập phân, ≤ `MAX_PROPERTY_ID` (2^24 − 1) | `csv-row.ts:21`; `import.service.ts:267-279` |
| 2 | `landUseCode` | có | Mã Phụ lục II TT 08/2024; mã trước 2024 bị từ chối; `useType` suy ra từ mã | `csv-row.ts:22-23`; `import.service.ts:281-282` |
| 3 | `tenureType` | không | `PERPETUAL` \| `FIXED_TERM` \| `PROJECT_LEASEHOLD`; bỏ trống = hình thức thông thường của mã; được kiểm theo luật | `csv-row.ts:24-30`; `import.service.ts:496-506` |
| 4 | `landUserType` | không | `CNV` \| `CDS` \| `TKT` \| `TCN` \| `TSN`; bỏ trống = cá nhân | `csv-row.ts:31-32`; `land-use-code.map.ts:277-286` |
| 5 | `culturalPreservation` | không | `true/1/yes/y`: đất cộng đồng giữ bản sắc văn hóa (Điều 178 khoản 4) | `csv-row.ts:33-37`; `import.service.ts:508-510` |
| 6 | `certificateSerial` | có | 2 chữ cái + 6 chữ số (`/^[A-ZĐ]{2}\s?\d{6}$/i`) | `csv-row.ts:38`; `import.service.ts:46, 299-305` |
| 7 | `bookEntryNumber` | có | Số vào sổ | `csv-row.ts:39`; `import.service.ts:338` |
| 8 | `mapSheetNumber` | không | Số tờ bản đồ | `csv-row.ts:40-41` |
| 9 | `landOrigin` | không | Nguồn gốc sử dụng đất | `csv-row.ts:42-43` |
| 10 | `address` | có | Đúng một cấp xã, tỉnh liền sau; tra trong `administrative_units`; xã quyết định văn phòng phụ trách | `csv-row.ts:44`; `import.service.ts:310-315, 120-121` |
| 11 | `area` | có | Số dương; bỏ dấu phẩy; lưu Decimal 2 chữ số thập phân | `csv-row.ts:45`; `import.service.ts:294-297, 343` |
| 12 | `issuingAuthority` | có | Tên cơ quan hiện hành (tên cũ bị từ chối) | `csv-row.ts:46`; `import.service.ts:307-308` |
| 13 | `issueDate` | có | `DD/MM/YYYY` | `csv-row.ts:47-48`; `import.service.ts:317, 516-526` |
| 14 | `expiryDate` | có điều kiện | `DD/MM/YYYY`; bắt buộc nếu không phải PERPETUAL, cấm nếu là PERPETUAL; phải sau `issueDate` | `csv-row.ts:49-50`; `import.service.ts:364-390` |
| 15 | `encumbranceStatus` | không | `FREE` \| `MORTGAGED` \| `LITIGATED` \| `RESTRICTED`; mặc định FREE | `csv-row.ts:51-52`; `import.service.ts:484-493` |
| 16 | `isLongTermInvestmentProject` | không | `true` nâng trần thuê dự án từ 50 lên 70 năm (Điều 172 khoản 1 điểm c) | `csv-row.ts:53-54` |
| 17 | `supersedesPropertyIds` | không | `"1001;1002"`: các GCN mà GCN này thay thế (D83/D90) | `csv-row.ts:55-56`; `import.service.ts:441-460` |

Quy tắc của cột `supersedesPropertyIds`:
- Tách theo `;`, bỏ trùng, mỗi id phải là số ≤ `MAX_PROPERTY_ID`, nếu không thì báo `InvalidSupersedes`.
  Thửa không được tự thay chính mình, nếu có thì báo `SelfSupersession` (`import.service.ts:441-460`).
- Thửa tiền nhiệm phải có trong sổ (`PredecessorNotFound`) và đã từng được cấp (`PredecessorNeverIssued`).
- Nếu tiền nhiệm đã có thửa kế nhiệm khác thì chỉ cảnh báo `PredecessorAlreadySucceeded`
  (`import.service.ts:195-260`).

Cột **không có** trong CSV: `ownerCommitment` (sinh lúc cấp) và `useType` (suy ra từ mã)
(`csv-row.ts:15-19`).

### 8.2 Lý do thu hồi (không phải tệp, là body JSON)

`POST` thu hồi nhận `CreateRevocationDto` (`web-app/backend/src/government/dto/revocation.dto.ts:4-26`):

| Trường | Kiểu | Ý nghĩa | file:line |
|---|---|---|---|
| `propertyId` | string số | Thửa bị thu hồi | `revocation.dto.ts:5-8` |
| `reasonCode` | int 1–5 | 1 nhà nước thu hồi, 2 cấp sai, 3 tranh chấp/tòa án, 4 hết hạn, 5 khác | `revocation.dto.ts:10-15` |
| `detailText` | string, 1–500 ký tự | Lý do chi tiết dạng văn bản tự do | `revocation.dto.ts:17-25` |

- Chỉ `detailHash = keccak256(UTF-8(detailText))` được đưa lên chain
  (`web-app/backend/src/government/revocation.service.ts:84-85`).
- Văn bản gốc nằm ở dòng `Revocation` trong DB.

### 8.3 Archive tải về và bundle nạp vào trình duyệt

- Cổng cơ quan tải archive qua `govDownload` → `downloadBlob`. Tên tệp lấy từ `Content-Disposition`
  (`web-app/frontend/src/features/government/api/gov-client.ts:55-62`).
- Cổng công dân và quầy chuyển nhượng đọc bundle bằng `readBundleFiles` (`web-app/frontend/src/lib/bundle.ts:125-140`).
  - Đầu vào chấp nhận: ZIP của một thửa, thư mục một thửa đã nén, hoặc chọn cùng lúc 2 tệp JSON.
  - Khi đọc ZIP, chỉ giải nén các tệp `.json`.
  - Có nhiều hơn một `receipt.json`/`secret.json` thì báo `multiple-properties`. Vì vậy **cả archive đợt
    nạp thẳng sẽ bị từ chối** (`bundle.ts:88-99`).

---

## 9. Lệch giữa tài liệu và code

| # | Tài liệu nói | Code làm | Bằng chứng |
|---|---|---|---|
| 1 | `CODING_ROADMAP.md` D31 (dòng 43), §3.1 bảng (dòng 401) và JSON mẫu (dòng 421): `siblings[20]`, `pathIndices[20]`, "...×20". Thêm `CODING_ROADMAP.md:232, 241, 575` và `PAPER_ALIGNMENT_NOTES.md:93` | Độ dài **24** (D71); `buildReceipt` ném lỗi nếu khác 24 | `treeDimensions.ts:43`; `receipt.builder.ts:55-60` |
| 2 | §3.1 (dòng 402): `leaf` = "Poseidon(6 field)" | Lá có **7** đầu vào, thêm `offchainHash` (D36) | `leafFields.ts:90-98` |
| 3 | §3.1 JSON mẫu (dòng 422-427): `record` có 13 khóa | `record` có **16** khóa; mẫu thiếu `landUserType`, `mapSheetNumber`, `landOrigin` | `receipt.ts:61-90`; `record.mapper.ts:112-128` |
| 4 | D31 / §3.1 (dòng 391): "ZIP gồm **2 file**" | Mỗi thửa có **4** tệp: thêm `certificate.pdf`, `README.txt` | `issuance.service.ts:118-130` |
| 5 | §3.1 (dòng 446-452): `batch-<id>.zip`, mỗi thửa `{receipt.json, secret.json, certificate.pdf}`, manifest gồm "danh sách thửa + rootVersion + txHash". D42 (dòng 60) tương tự | Tên `round-<id>-<officeCode>.zip`, mỗi văn phòng một tệp (D88), mỗi thửa 4 tệp. Manifest có thêm `kind:"round"`, `roundId`, `officeCode`, `publishedAt`, và mỗi thửa có `certificateSerial`, `leaf`, `kind`. D88 trong bảng quyết định đã ghi đúng, nhưng phần thân §3.1 chưa cập nhật | `archive.service.ts:26-27, 40-73`; `CODING_ROADMAP.md:108` |
| 6 | D31 / §3.1: `secret.json` "**không bao giờ rời browser**" | Secret do **backend** sinh (D14), lưu trên `IssuanceRequest`/`TransferRequest` tới lúc confirm, sau đó nằm trong `ChangeSetArchive.zip` trên máy chủ tối đa 7 ngày. D14/D42 đã ghi giới hạn này, nhưng câu ở D31/§3.1 không đúng | `issuance.service.ts:67-69`; `issuance-request.service.ts:57-63`; `changeset.service.ts:582, 600, 659-669`; `archive.service.ts:5-6, 30-32` |
| 7 | `README.txt` viết "gồm 3 tệp" | Thư mục có 4 tệp (tính cả README) | `issuance.service.ts:199` và `:118-130` |
| 8 | `README.txt` viết "Hệ thống KHÔNG lưu bản sao" | Máy chủ giữ archive có `secret.json` tới `expiresAt` (7 ngày) | `issuance.service.ts:208-209`; `archive.service.ts:5-6, 31-32` |
| 9 | `README.txt` nhắc "Cổng Chủ sở hữu" | Cổng hiện tên "Cổng công dân" (D49 gộp chủ sở hữu và người kiểm tra) | `issuance.service.ts:203, 216`; `web-app/frontend/src/i18n/dictionaries/vi.json:49` |
| 10 | `README.txt` viết proof cũ đi "mỗi lần có giao dịch chuyển nhượng" | Mỗi lần công bố root (cả cấp mới và thu hồi) đều làm cũ mọi `merkleProof` | `issuance.service.ts:215-216` |
| 11 | Chú thích `receipt.ts:63`: `CNV/CDS/TKT/**TCC**/TSN` | Enum là `TCN` | `land-use-code.map.ts:19`; `csv-row.ts:31` ghi đúng `TCN` |
| 12 | Khai báo TS `ReceiptRecord extends ReceiptDescriptiveFields` (trường mô tả đứng trước) | JSON thực tế đặt 6 trường lá trước | `receipt.ts:82`; `receipt.builder.ts:77-80`; file mẫu `blockchain/bundles/b1/receipt.json` |
| 13 | §3.1 (dòng 398): `transactionHash` là "tx của `publishRoot()`" | Là nhãn tùy chọn do frontend gửi, không được kiểm. Thiếu thì receipt ghi `""` còn manifest ghi `null`, hai tệp không nhất quán. Trên Sepolia, QR khi đó thành `https://sepolia.etherscan.io/tx/` không có hash | `confirm-draft.dto.ts:6-26`; `round-archive.builder.ts:66`; `archive.service.ts:47`; `issuance.service.ts:155-157` |
| 14 | D31: chỉ "thêm mới `rootVersion` + `record`"; bảng ánh xạ §3.1 không có `merkleRoot` | Receipt có thêm `merkleRoot`. Cần đối chiếu với bài báo SmartCert, vì repo không có bản gốc | `receipt.ts:97` |
| 15 | Tên `IssuerCertificateChain` gợi ý một chuỗi chứng chỉ | Chỉ chứa 1 chứng chỉ (của cơ quan phát hành); root CA được ghim riêng (D78) | `issuer.service.ts:56, 87`; `web-app/backend/certs/issuer.cert.pem` (1 khối BEGIN CERTIFICATE) |
| 16 | Mô tả OpenAPI của `/import` nói `tenureType` "được suy ra … chứ không đọc từ file" và chỉ liệt kê 11 cột | CSV **có** đọc cột `tenureType` tùy chọn (D2 sửa đổi) và có 17 cột. Mô tả thiếu `tenureType`, `landUserType`, `culturalPreservation`, `mapSheetNumber`, `landOrigin`, `isLongTermInvestmentProject` | `government.controller.ts:155-160`; `csv-row.ts:24-30, 59-77`; `import.service.ts:285-292` |
| 17 | `IMPORT_COLUMNS` trông như định nghĩa thứ tự cột | Hằng này được export nhưng không nơi nào dùng. Parser đọc theo tên header, nên thứ tự cột tùy ý | `csv-row.ts:59-77`; `import.service.ts:85-90` (grep `IMPORT_COLUMNS` chỉ có định nghĩa) |
| 18 | Chú thích `proof-file.ts:11-13`: `/resident/proof` chạy cùng kiểm tra trước khi cho tải | Không file nào trong `features/resident/proof` import `proof-file`; người dùng duy nhất là `verify-workbench.tsx:31` | grep `proof-file` trong `web-app/frontend/src` |
| 19 | Chú thích `pdf.service.ts:15`: QR "trỏ tới root on-chain" | Trên Sepolia, QR trỏ tới **giao dịch** (Etherscan `/tx/`), không trỏ thẳng tới root. Trên mạng cục bộ, QR là JSON tham chiếu root | `pdf.service.ts:186-192`; `chain.service.ts:164-166` |
| 20 | File mẫu cục bộ `blockchain/bundles/b1/receipt.json` (09/09/2026, gitignored) | Có `siblings`/`pathIndices` dài 20, tức độ sâu đã ngừng dùng. Cổng công dân sẽ báo `depth-retired`. Không dùng file này làm ví dụ độ dài trong thesis | `treeDimensions.ts:57`; `bundle-integrity.ts:83-89` |
