# E2: bằng chứng trên Sepolia (EC8, EC2, chuẩn bị EC3 và EC10)

Chạy 18/12/2026 23:49 tới 19/12/2026 (giờ VN). Sepolia chỉ đọc (`eth_call`, log, receipt, block), không gửi giao dịch nào. `raw/` và `scripts/` là thư mục con của thư mục này. `B/` = `benchmarks/2026-11-12-hcmc-4.5M-final/`.

Contract bench: RootRegistry `0xC7848D47591055d4FE93468b0e2Fb0590F8C91aa`, LandRegistryVerifier `0x0bE5EE780Cd46d8fB5449783D43067e7e35D4cD6`. Contract hệ thống: RootRegistry `0x173637ec906aF093C92e86C0E11d95849Fa77eb5`. CSDL bench: `land_registry_bench_final_sepolia` (chỉ SELECT).

## Tóm tắt

| Phần | Kết quả | File |
|---|---|---|
| EC8 | Giao dịch ngày 2 đúng như brief: 950 thu hồi trên chain, và 2.994 chuyển nhượng + 950 cấp + 950 thu hồi trong CSDL của cùng đợt, cùng root. Cả 5 đợt khớp | `raw/round-txs.json` |
| 108 triệu gas so với 2^24 | Phần thực thi 15.327.563 (dưới 16.777.216), phần trạng thái 93.121.920. Giá 97.920 mỗi ô mới kiểm được từ receipt, không chỉ từ văn bản EIP | `raw/new-slots-day2.txt`, `raw/round-gas-system.md`, `raw/eip-excerpts.txt` |
| EC2 trên Sepolia | Cây dựng lại từ 4.499.050 lá = `latestRoot` đọc từ Sepolia (version 6). 2.997/2.997 path đúng, 203/203 thửa thu hồi trả 410 | `raw/rebuild-compare.txt`, `raw/tree-check.txt` |
| EC3 (script) | Chạy được không cần tài khoản hay API key trên cả hai contract: 19/19 và 17/17 phép kiểm đạt | `raw/outsider-bench.txt`, `raw/outsider-system.txt` |
| EC10 (script) | Chạy được với proof thật. **Có ba ca mà chain và off-chain không cùng tên lỗi hoặc không cùng kết luận** (mục 4) | `raw/ec10-trial.txt` |

## 1. EC8: một ngày làm việc trong một giao dịch

Lệnh: `. scripts/env.sh; node scripts/read-round-txs.js > raw/round-txs.json`. Mọi số dưới đây đọc lại từ Sepolia ngày 18/12, và khớp file tháng 11 (`matchesNovemberFile: true` ở cả 6 giao dịch).

### 1.1 Giao dịch ngày 2

| Mục | Giá trị |
|---|---|
| tx | `0x4b919c6c8bd8b753238f7644b8608c3ddf50c4962c46c295be0223786f4cd997` |
| status | `0x1` (thành công) |
| người gửi → nơi nhận | `0xc128Eb26F177BB6a3b4374A715be350887ED7726` → RootRegistry bench |
| hàm | `publishRootWithRevocations`, calldata 91.428 byte |
| gas limit của giao dịch / gas đã dùng | 109.311.360 / **108.449.483** |
| block | 12.119.286, 2026-11-12 13:56:48 UTC, 234 giao dịch |
| gas limit / gasUsed của block | 200.000.000 / 144.236.160 |
| log | 951 = 1 `RootPublished` + 950 `PropertyRevoked`, đều từ RootRegistry |
| calldata giải mã | 950 thu hồi, 950 id khác nhau (không trùng), mã lý do 2 cho cả 950; thứ tự id = thứ tự event |
| root | newRoot trong calldata = event = `change_sets.newRoot` trong CSDL; `previousRoot` = root của đợt trước |
| CSDL, đợt 2 (version 3) | 2.994 chuyển nhượng, 950 cấp, 950 thu hồi; 950 dòng thu hồi = 950 event (id, mã lý do, hash) |

**Đọc cho đúng:** trên chain chỉ thấy 950 thu hồi và root mới. Số 2.994 và 950 cấp nằm trong root, không nằm trong calldata hay event; chúng lấy từ CSDL. Cái nối hai bên là root: root của đợt bằng root trong event, và cây dựng lại từ CSDL sau đợt cuối bằng `latestRoot` (mục 2).

### 1.2 Cả năm đợt và genesis

| Ngày | Ver. | tx | Block | Giờ (UTC, 12/11/2026) | Gas limit tx | Gas đã dùng | Trạng thái (suy ra) | Thực thi (suy ra) | Log | Thu hồi trên chain | CSDL: chuyển / cấp / thu hồi |
|---|---|---|---|---|---|---|---|---|---|---|---|
| genesis | 1 | `0x3a09b5cb…c785` | 12119243 | 13:48:00 | 466.361 | 461.531 | 391.680 | 69.851 | 1 | 0 | không có đợt |
| 1 | 2 | `0xedc28857…2568` | 12119252 | 13:49:48 | 109.322.863 | 108.460.895 | 93.121.920 | 15.338.975 | 951 | 950 | 2.994 / **0** / 950 |
| 2 | 3 | `0x4b919c6c…d997` | 12119286 | 13:56:48 | 109.311.360 | 108.449.483 | 93.121.920 | 15.327.563 | 951 | 950 | 2.994 / 950 / 950 |
| 3 | 4 | `0xa09198ec…5fd9` | 12119331 | 14:06:00 | 109.322.851 | 108.460.883 | 93.121.920 | 15.338.963 | 951 | 950 | 2.994 / 950 / 950 |
| 4 | 5 | `0xd15945c7…d529` | 12119376 | 14:15:00 | 109.322.875 | 108.460.907 | 93.121.920 | 15.338.987 | 951 | 950 | 2.994 / 950 / 950 |
| 5 | 6 | `0xd49ffd47…a2cb` | 12119420 | 14:23:48 | 109.322.851 | 108.460.883 | 93.121.920 | 15.338.963 | 951 | 950 | 2.994 / 950 / 950 |

Tổng gas năm đợt: **542.293.051** = `totalGas` trong `B/data/phase3-sepolia/month.json`. Ngày 1 không có thửa cấp, đúng như brief dặn.

Contract hệ thống còn một giao dịch lớn hơn: version 8 ngày 28/10/2026, **989 thu hồi (đúng bằng cap)**, 112.905.092 gas (`raw/round-gas-system.md`, tx trong `raw/outsider-system.txt`).

### 1.3 Vì sao 108 triệu gas qua được khi EIP-7825 đặt trần 2^24

Nguyên văn, đọc 18/12/2026 (`raw/eip-excerpts.txt`):

| Nguồn | Câu |
|---|---|
| [EIP-7825](https://eips.ethereum.org/EIPS/eip-7825), Final | "Enforce a protocol-level maximum of 16,777,216 gas (2^24) for any single transaction." |
| [EIP-8037](https://eips.ethereum.org/EIPS/eip-8037), Last Call (hạn 01/11/2026) | "the transaction gas limit set in EIP-7825 only applies to execution-gas, while state-gas is capped by tx.gas" |
| EIP-8037 | "The total gas cost of a transaction is the sum of both dimensions." |
| EIP-8037 | "At the block level, only the gas used in the bottleneck resource is considered when checking if the block is full" |
| EIP-8037, tham số | `CPSB` 1530 gas mỗi byte trạng thái; `STATE_BYTES_PER_STORAGE_SET` 64. Một ô nhớ mới: 64 × 1.530 = **97.920** gas trạng thái |
| [EIP-7773](https://eips.ethereum.org/EIPS/eip-7773), Last Call (hạn 31/12/2026) | meta-EIP của Glamsterdam, có EIP-8037 trong danh sách; Sepolia 2026-10-06 13:53:36 UTC, Hoodi 2026-12-15 19:12:24 UTC, **Mainnet còn trống** |

Tách gas. Receipt không có trường riêng cho gas trạng thái (`receiptFieldsBeyondTheUsual: []`) và node từ chối `debug_traceTransaction`, nên phép tách là **suy ra**, nhưng từng bước kiểm được:

1. Số ô nhớ mới đọc thẳng từ trạng thái ở block N−1 và N: 951 ô đổi từ 0 sang khác 0 (950 từ của bitmap + `rootHistory[3]`), ba ô `latestRoot`, `lastUpdatedAt`, `rootVersion` chỉ đổi giá trị (`raw/new-slots-day2.txt`).
2. Giá một ô đo được từ receipt: `publishRoot` lần đầu (4 ô mới) 461.531, các lần sau (1 ô mới) 167.771. Hiệu 293.760 / 3 = **97.920**, đúng bằng số trong EIP. Phần còn lại là 69.851 ở cả hai (`raw/round-gas-system.md`).
3. Trạng thái: 951 × 97.920 = 93.121.920. Thực thi: 108.449.483 − 93.121.920 = **15.327.563**, tức 91% của 2^24.
4. Kế toán hai chiều thấy ngay ở block 12119376: `gasUsed` của block (108.301.050) **nhỏ hơn** gas của một giao dịch trong nó (108.460.907).
5. Từ đợt 989: mỗi thu hồi tốn (15.964.292 − 69.851) / 989 = 16.071 gas thực thi, nên 2^24 cho phép (16.777.216 − 69.851) / 16.071 = 1.039,6. Trần đo được là **1.039**, khớp.

### 1.4 Mainnet và Sepolia lúc đo

`node scripts/network-state.js`, RPC công khai publicnode.com (`raw/network-state.txt`):

| | Mainnet | Sepolia |
|---|---|---|
| Thời điểm, block | 2026-12-18 16:57:35 UTC, 26.658.575 | 16:57:36 UTC, 12.364.045 |
| Glamsterdam (`blockAccessListHash` trong block) | **chưa** | có |
| Block gas limit | 60.000.000 | 199.414.639 |
| Base fee của block / trung vị 1.024 block | 0,3936 / 0,3722 gwei (p10 0,158, p90 0,782) | gần 0 |
| Phí ưu tiên, trung vị | 0,0647 gwei | 0,02 gwei |

**Giá gas mainnet dao động mạnh.** Ngày 12/11 là 0,0464 + 0,0035 = 0,0499 gwei (`B/data/phase2/summary.txt`); ngày 18/12 là 0,3722 + 0,0647 = 0,437 gwei, gấp khoảng 8,8 lần. Cùng 545.406.014 gas mỗi tháng, chi phí suy ra là 0,027 ETH theo giá tháng 11 và **0,238 ETH** theo giá hôm nay. Nếu Ch5 nêu tiền thì nên nêu hai ngày, hoặc một khoảng.

## 2. EC2: cây đúng với sổ

### 2.1 Trên bộ bench Sepolia (5 đợt)

Làm trên bản nhân `land_registry_ch5_e2`. Bước path chạy **trước** khi dựng lại, nên nó kiểm cây do năm đợt cập nhật dần.

| Phép kiểm | Kết quả | File |
|---|---|---|
| Path, so với `latestRoot` đọc từ contract (`scripts/run-tree-sample.sh`) | 3.200 thửa: 2.997 ISSUED trả 200, **2.997 path băm ra đúng `latestRoot`**; 203 REVOKED trả 410; id không tồn tại trả 404; 0 lỗi | `raw/tree-check.txt` |
| Mẫu | 2.000 rải đều + 1.200 chọn riêng (500 chuyển nhượng, 500 cấp lại, 200 thu hồi) | `raw/extra-ids.txt` |
| Dựng lại từ các dòng ISSUED (`scripts/run-rebuild.sh`) | 4.499.050 lá, 15.747.155 node | `raw/rebuild.txt` |
| Root dựng lại so với Sepolia, đọc 19/12/2026 01:03:47 UTC, block 12.366.331 | `17591778503492655023037305380231242169521920653604128098119678316960244675602`, version 6, **MATCH** | `raw/rebuild-compare.txt` |
| Cả tập node: cây cập nhật dần (CSDL gốc) so với cây dựng lại (bản nhân) | cùng 15.747.155 node, cùng hai tổng kiểm | `raw/node-set-checksum.txt` |

Số lá tự kiểm: 4.500.000 − 4.750 thu hồi + 3.800 cấp = 4.499.050.

**Không được dẫn thời gian dựng lại của lần này.** `rebuild.txt` in 29.323 giây vì máy vào Modern Standby từ 00:12 tới 07:45 (nhật ký hệ thống), và có việc khác chạy song song. Số thời gian dùng được là của lần A2 tháng 11: 2.311,8 giây.

### 2.2 Lần A2 cũ (một tháng, 44 đợt, mạng cục bộ), đọc lại từ file thô

| Mục | Giá trị | File |
|---|---|---|
| Root dựng lại = root đã publish ở đợt 44 | MATCH | `B/data/a2-tree-check/rebuild-compare.txt` |
| Lá / node / thời gian | 4.499.051 / 15.747.635 / 2.311,8 giây | `…/rebuild.txt` |
| Mẫu | 3.200: 2.991 path đúng, 209 thu hồi trả 410, 0 lỗi | `…/tree-check.txt` |
| Số đợt và khối lượng trong `land_registry_bench_final_hh` | 44 đợt; 65.868 chuyển nhượng, 20.890 thu hồi, 19.941 cấp | truy vấn lại 19/12 |

**EC2 ghi "after one month".** Chỉ lần A2 cục bộ đủ một tháng; lần Sepolia là năm ngày. Nên dẫn A2 cho câu tiêu chí, và lần Sepolia như phép lặp lại trên mạng công khai.

## 3. EC3: người ngoài đọc được gì từ chain

Script: `scripts/read-registry-as-outsider.js`. Không cần tài khoản, không API key, và không gọi server của sổ (trừ khi thêm `--db` để so). Dùng lại cho contract mới:

```
node scripts/read-registry-as-outsider.js <RootRegistry mới> --from=<giờ ISO ngay trước khi deploy> \
  "--org=<tên tổ chức trong deployments/sepolia.json>" --db=<CSDL của lần chạy> --plot=301 --json=raw/outsider-run.json
```

| | Contract bench | Contract hệ thống |
|---|---|---|
| Version (`RootPublished`) | 6 | 10 |
| `PropertyRevoked` theo version | v2 tới v6: 950 mỗi đợt, tổng 4.750 | v2: 1, v4: 3, v6: 2, v8: 989, v9: 11, tổng 1.006 |
| `rootHistory(v)` = root trong event, mọi v | đạt | đạt |
| `isRevoked` đúng cho mọi thửa có event, sai cho id bên cạnh | 4.750 / 4.750 | 1.006 / 1.006 |
| `AuthorityRegistered` | 1 ví | 1 ví |
| `authorityInstitute` = keccak256("So Tai nguyen va Moi truong TP.HCM") | đạt | đạt |
| So với CSDL: root, giao dịch, thu hồi (id, version, mã, hash) | khớp hết | khớp hết |
| Lịch sử từng thửa | 298225, 5473, 2738 | 100002, 203 |
| Phép kiểm đạt | 19/19 | 17/17 |
| File | `raw/outsider-bench.txt` | `raw/outsider-system.txt` |

Rộng hơn từng thửa: **mọi** dòng `property_events` có (rootVersion, txHash) của một root trên chain: 23.520/23.520 ở CSDL bench, 3.064/3.064 ở CSDL hệ thống (`raw/events-vs-roots.txt`).

**Chọn RPC.** publicnode.com chỉ giữ log của khoảng 60.000 block gần nhất (8 ngày) và trả "pruned history unavailable" cho phần cũ hơn (`raw/publicnode-log-window.txt`). Script mặc định dùng `sepolia.gateway.tenderly.co`, không cần khoá, tối đa 1.400 block mỗi lần hỏi log; một lần chạy mất 1 tới 2 phút. "Không cần tài khoản" đúng, nhưng phụ thuộc một node công khai còn giữ log cũ.

Người ngoài **không** thấy được từ chain:

| Điều | Căn cứ |
|---|---|
| Số chuyển nhượng và số cấp trong một đợt | ngày 1 (0 cấp) và ngày 2 (950 cấp) có cùng số log và cùng 91.428 byte calldata |
| Thửa nào được cấp hoặc chuyển nhượng | không có event nào cho hai việc này |
| Chi nhánh nào nộp hoặc duyệt hồ sơ | mọi đợt do một ví trung tâm ký; calldata không có mã đơn vị |
| Nội dung lý do thu hồi | chỉ có mã 1 tới 5 và `detailHash` |

Hai điều người ngoài thấy được mà dễ bị bỏ sót:

1. **`detailHash` không có salt**, nên lý do ngắn, dễ đoán có thể bị dò lại. Thử trên bench: hash của cả 950 thửa mỗi đợt đúng bằng keccak256("bench replay, day N") (`raw/detail-hash-guess.txt`). Hai thửa cùng câu lý do có cùng hash. Câu ở `implementation.tex` (hash cho phép chứng minh văn bản "without publishing the text") vẫn đúng; chỉ không nên viết rằng hash giấu được lý do.
2. Việc đổi vai trò cũng công khai: contract hệ thống có event trao `DEFAULT_ADMIN_ROLE` cho `0x1670…fFBe` (block 12326136) rồi gỡ khỏi ví deploy (block 12326137).

## 4. EC10: cùng một proof, hỏi contract ở đúng block

Script: `scripts/verify-proof-at-block.js <proof.json> <verifier> <block | latest>` (một `eth_call`; block cũ cần node giữ trạng thái cũ). Bộ ca: `scripts/run-ec10.sh`. Proof là **proof thật**, tạo từ hai bundle bench để ngoài repo (thửa 7525 ở đợt 5, thửa 15733 ở đợt 4); `raw/ec10/proof-*.json` chỉ có proof, public signals và xác nhận. Cột off-chain là `POST /api/proof/verify` của backend, **không phải trang kiểm proof**; trang dùng cùng thứ tự kiểm (`proof-pipeline.ts`, `CHECK_ORDER`) nhưng chưa được chạy ở đây.

| Ca | Block | Trên chain | Off-chain | Giống? |
|---|---|---|---|---|
| Proof đủ, ownership | 12366337 | valid | valid | có |
| Proof đủ, mortgage | 12366337 | valid | valid | có |
| Path cũ, thời gian mới | 12366335 | `RootMismatch` | `RootMismatch` | có |
| Xác nhận của thửa khác | 12366337 | `InvalidAttestation` | `InvalidAttestation` | có |
| Sửa `propertyId` sau khi tạo proof | 12366337 | `InvalidProof` | `InvalidProof` | có |
| Không kèm xác nhận | 12366337 | `AttestationExpired` | `InvalidAttestation` | **khác tên** |
| Root cũ và thời gian cũ | 12366335 | `RootMismatch` | `StaleTimestamp` | **khác tên** |
| Xác nhận vừa ký (block mới nhất có giờ sớm hơn giờ ký) | 12366336 | `InvalidAttestation` | valid | **khác kết luận**, tới block kế tiếp |
| Cùng proof đủ đó, 622 giây sau | 12366383 | `StaleTimestamp` | `StaleTimestamp` | có |
| … và hỏi lại đúng block 12366337 | 12366337 | valid | không so (block cũ) | – |

Hai dòng cuối: `raw/ec10-stale.txt`; lời gọi ở block 12366337 cũng cho kết quả valid qua RPC công khai không khoá.

Proof của version 5 hỏi lại ở các block trong quá khứ (không có xác nhận, nên lỗi tốt nhất có thể là `AttestationExpired`, nghĩa là đã qua ba phép kiểm proof, root và thời gian):

| Block | Trạng thái của sổ | Contract trả |
|---|---|---|
| 12119375 | trước khi v5 được publish | `RootMismatch` |
| 12119400 và 12119419 | v5 là root mới nhất | `AttestationExpired` |
| 12119420 | block publish v6 | `RootMismatch` |

Ba chỗ khác nhau, và nguyên nhân:

1. **Không kèm xác nhận**: contract nhận hạn bằng 0 nên báo hết hạn. Brief đã ghi.
2. **Proof hỏng hai điều cùng lúc**: trang và backend kiểm thời gian trước (`StaleTimestamp`), contract kiểm theo thứ tự proof, root, thời gian (`LandRegistryVerifier.sol`, `verifyOwnership`). **Brief chưa ghi ca này.** Nó chạm thẳng gian lận (b): proof cũ của người bán mà quá 10 phút thì trang báo `StaleTimestamp`, contract báo `RootMismatch`. Muốn hai bên cùng `RootMismatch` thì kiểm proof đó **trong vòng 10 phút** kể từ lúc tạo, tức là tạo proof ngay trước khi publish đợt.
3. **Xác nhận vừa ký**: hạn 600 giây tính từ đồng hồ server, contract tính từ giờ block. Đã quan sát thật: bị từ chối ở block 12366336, được nhận ở 12366337.

Trong cả ba, contract đều từ chối; không có ca nào contract nhận mà off-chain từ chối. Nhưng câu của EC10 ("rejected with its named reason, the same on and off the chain") **không đúng nguyên văn** cho ca 1 và 2.

## 5. Chỗ lệch với `thesis/notes/brief-ch5.md`

| Brief | Thực tế |
|---|---|
| Mục 4: một thu hồi khoảng 114.900 gas (Sepolia) | Đó là số từ `estimateGas`. Gas trả thật trung bình 113.981 (đợt 950) và 113.991 (đợt 989), tính (gas đợt − 167.771) / số thu hồi |
| Mục 4: `publishRoot` trên Sepolia chỉ có số lần đầu | Các lần sau: **167.771** (bốn lần, contract hệ thống). So với 64.339 của mạng cục bộ |
| Mục 4, D6: 0,027 ETH mỗi tháng | Đúng với giá 12/11; theo giá 18/12 là 0,238 ETH |
| Bẫy 2: một ngoại lệ của EC10 | Có thêm ngoại lệ thứ hai (mục 4, điểm 2) |
| EC2: Sepolia "version 6" | Đúng, và đã lặp lại |
| EC8 | Đúng từng số |

## 6. Không xác minh được

- Gas trạng thái của một giao dịch không đọc được trực tiếp: receipt không có trường này, `debug_traceTransaction` bị từ chối. Số 93.121.920 và 15.327.563 là suy ra.
- Số chuyển nhượng và cấp của một đợt không kiểm được chỉ từ chain.
- Kết quả trên trang kiểm proof (trình duyệt) chưa chạy; cột off-chain là route của backend.
- Event của ba đợt và thửa 301: chờ lần chạy của tác giả.
- Ngày mainnet lên Glamsterdam: EIP-7773 chưa ghi.

## 7. Dọn dẹp

- Đã xoá: CSDL `land_registry_ch5_e2`, `blockchain/deployments/sepolia-bench.json`, hai bundle bench có secret ở scratchpad, báo cáo tạm của `treeCheck` trong `blockchain/bench/results/`. Backend cổng 3002 đã tắt.
- Không đụng: các CSDL gốc (chỉ SELECT), `sepolia.json`, `localhost.json`, cổng 8545 và 3003. Không commit, không sửa code sản phẩm.
- Quét secret trên 40 file với mọi giá trị của ba file `.env` và hai `ownerSecret` đã dùng: không có khoá, URL RPC, `GOV_API_KEY` hay secret nào. `scripts/env.sh` chỉ có chuỗi kết nối mặc định của Postgres cục bộ, như `B/scripts/lib.sh`. Các giá trị `.env` có xuất hiện đều công khai: từ "sepolia", tên tổ chức, địa chỉ ví attester và admin (đọc từ event trên chain).
- Muốn chạy lại `run-tree-sample.sh`, `run-rebuild.sh`, `run-ec10.sh`: nhân bản lại CSDL và chép lại `sepolia.json.bench` thành `blockchain/deployments/sepolia-bench.json` trước.
