# E1: kiểm mọi con số của Chương 5 với file thô (18–19/12/2026)

Cách làm: chỉ đọc. Không chạy server, không đo thời gian, không gửi giao dịch. Mọi trung vị, trung bình, tổng, tỉ lệ được tính lại bằng `recompute.js` từ file thô; kết quả lưu ở `recompute-output.txt`.

Ký hiệu nguồn:

- `D/` = `benchmarks/2026-11-12-hcmc-4.5M-final/data/`
- `R:n` = dòng n của `recompute-output.txt` (cùng thư mục này)
- `BR/` = `blockchain/bench/results/` (bị gitignore, chỉ có trên máy này)
- **đo** = đọc thẳng từ giao dịch, đồng hồ hoặc file; **ước lượng** = `eth_estimateGas`; **suy ra** = phép tính, công thức ghi kèm
- A1–A6 = các lần đo bổ sung ngày 15/11 (README §14), không phải mã chỗ lệch
- "cục bộ" = Hardhat, luật gas của mainnet ngày 12/11 (chưa Glamsterdam); "Sepolia" = đã Glamsterdam

Máy bench: Ryzen 7 6800HS, 16 luồng, 15 GB RAM, Windows, **Node v22.15.0** (`D/phase1/prove.json`, khoá `machine`).

---

## 1. Chỗ lệch, xếp theo mức nghiêm trọng

### Mức N (nặng): viết theo ghi chú hiện tại thì câu trong bài sai hoặc không đứng được

| # | Ghi chú nói | File thô nói | Nên viết |
|---|---|---|---|
| N1 | EC9: công việc trên cây mỗi ngày "53–57 s" (brief §4, writing-plan:238) | Đây là **phép cộng**, và phép cộng của brief thiếu 359 thu hồi bị hoãn: A3 chỉ chiếu 4.535 lá (950+2.994+**591**), một ngày có **4.894** lá ở cả hai cấu hình (cục bộ 591+359 trong hai đợt, Sepolia 950 trong một đợt). Tính lại (R:176–181): 3,343 ms/lá × 4.894 = 16,4 s; ×2 (nháp và `confirm`) = 32,7 s; cộng 3.944 path × 5,752 ms = 22,7 s; **tổng 55,4 s** khi ấm, 57,2 s khi lần chiếu đầu nguội. Nếu tính cả bước đọc dòng và băm lá (`leafUpdates`): **58,4–61,7 s**. Phần **ghi node vào Postgres** trong `confirm` chưa bao giờ được đo riêng, nên cũng không nằm trong tổng | Không viết "đạt" bằng số này. Phải đo thẳng (E4 có script `tree-day.cjs`) và nói rõ "computation on the tree" gồm những gì |
| N2 | Một thu hồi "khoảng 114.900 gas" và phương án loại "447.940 gas" (brief §4 mục 5.5, writing-plan:205, 208) | Cả hai là `eth_estimateGas`, không phải gas giao dịch. `eth_estimateGas` trên Sepolia **luôn cao hơn gas thật 0,79% + 1.168**: công thức `floor(((G+2300)·64/63 + G−1)/2)` khớp **từng đơn vị** cả sáu giao dịch bench (R:95–100; gas limit đã gửi lấy từ `../E2-sepolia/raw/round-txs.json`). Gas thật: **113.991** mỗi thu hồi ở từ nhớ mới, **444.412** với struct (R:102, R:104) | "about 114,000 gas" và "about 444,000 gas". Nếu giữ 447.940 thì phải ghi "estimated with `eth_estimateGas`" |
| N3 | "block 200 triệu" là trần của một giao dịch (đề bài của hình 1) | Không phải. Giao dịch tối đa là 1.039 × 113.991 ≈ **118,6 triệu** (bitmap) và 316 × 444.412 ≈ **140,6 triệu** (struct) (R:107), đều dưới 200 triệu. Thứ chặn là 2^24 gas **thực thi**: tính lại từ gas giao dịch thật ra đúng 1.039,49 → 1.039 và 316,81 → 316 (R:105–106) | Hình 1 không vẽ 200 triệu như trần của giao dịch. Kết thúc mỗi đường ở trần của nó (mục 4.1) |
| N4 | `confirm` với 38 chi nhánh "+12–14%" (writing-plan:227, README §14.1) | Cùng ngày 1, cùng một archive, lần chạy lại của A3 có `confirm` **508,7 s** so với 372,2 s của tháng đo (**+36,7%**), gas bằng nhau từng đơn vị (R:188; `D/a3-draft-breakdown/month-day1.json`). Dao động giữa hai lần chạy lớn hơn hiệu ứng được quy cho 38 archive | Không quy +12–14% cho việc tách archive. Nói: "with 38 archives a round took 424–538 s, within the spread between runs" |
| N5 | Freeze trên chain "khoảng 98 triệu gas và 20 giao dịch mỗi ngày" (brief §4 mục 5.5) | 97.561.792 gas/ngày là **đo** (R:115), nhưng ở cấu hình của harness: gom 200 thửa một giao dịch, trên mạng cục bộ, luật gas trước Glamsterdam, 29/09. "20 giao dịch" là **suy ra**: ⌈3.944/200⌉ (R:118). Ở quầy, mỗi hồ sơ ký một lần: 3.944 giao dịch và ≈ **195 triệu** gas/ngày (suy ra; 49.501 mỗi lần từ `BR/2026-09-29T06-53-01-127Z/freeze-gas.json`; R:117) | Ghi rõ "batched by 200, measured on a local network before the fork". Không đặt cạnh số Sepolia trong cùng một cột |

### Mức B: số sai nhỏ, hoặc thiếu điều kiện đi kèm

| # | Ghi chú nói | File thô nói | Nên viết |
|---|---|---|---|
| B1 | `verifyMortgage` / `verifyTransfer` **262.029 / 267.077** (brief, writing-plan:199, README §6.1) | **262.041 / 267.065** (`D/phase1/gas-metrics.json`; `D/phase1/tests-blockchain.txt:72-74`). Lần chạy 18/12 (`blockchain/circuits/build/gas-metrics.json`): 255.204 / 262.017 / 267.077. Mỗi lần chạy lệch bội số của 12 gas vì số byte 0 trong proof ngẫu nhiên. Đây là `estimateGas`, không phải `eth_call` (`blockchain/test/contracts/LandRegistryVerifier.integration.test.ts:181`) | "about 255,000 / 262,000 / 267,000 gas" |
| B2 | EC9 tải "đạt" (4 kết nối: 215,6 req/s, p95 21 ms) | Đúng ở 4 kết nối. Một kết nối: 91,7 req/s (Sepolia). 16 kết nối: 208 req/s nhưng **p95 95 ms**; 50: p95 282 ms (`fig-latency-by-connections.csv`). Không có phép đo nào giữa 4 và 16 | "with 4 parallel connections". Không viết như thể đúng ở mọi mức tải |
| B3 | "Một ngày 535 s, `confirm` 476 s" | Là **trung vị của 5 ngày, gồm cả ngày 1** (ngày 1 không có thửa cấp: 436,1 s / 361,9 s) (R:52–53). Trung vị ngày 2–5: **539,0 s / 478,0 s**; trung bình ngày 2–5: 538,1 / 478,6 (R:58–59). Cục bộ ngày 2–22: 537,6 / 484,8 | Dùng ngày 2 trở đi: "about 540 s, of which about 480 s" |
| B4 | "chờ block 17–42 s" | `signMs` đo cả tiến trình `pnpm … sign:root`, gồm khởi động Hardhat (`web-app/backend/scripts/bench-replay-month.ts:477`). Trên mạng cục bộ, nơi block ra ngay, bước này vẫn mất 10,0–17,3 s cho hai đợt, tức ≈ 5–9 s mỗi đợt (R:30) | "signing and waiting for the block: 17–42 s, including the start of the signing script" |
| B5 | "PDF chiếm 93%" (brief §2) | Bundle (receipt + secret + PDF) = 99,720 / 107,831 = **92,48%** (R:172). PDF đo riêng là 104,979 ms, **lớn hơn** 99,720 vì script dựng PDF **lần thứ hai, tách riêng** (`web-app/backend/scripts/bench-confirm-breakdown.ts:86-89`) và `total` không cộng lần đó (dòng 117) | "building the bundle, almost entirely the PDF, takes 92%". Không viết "PDF 93%" và không đặt 105,0 cạnh 99,7 mà không giải thích |
| B6 | Tháng trên mainnet 0,027 ETH | Đúng ở giá 12/11 (0,046428 + 0,003518 = 0,049946 gwei; R:122–123), 55,65 USD. Nhưng ngày 18/12 giá p50 là 0,3722 + 0,0647 gwei (`../E2-sepolia/raw/network-state.txt:14-17`): cùng lượng gas tốn **≈ 0,238 ETH, gấp 8,7 lần** (R:219) | Nêu ngày và giá, và nói chi phí tỉ lệ thẳng với giá gas |
| B7 | "~54% block 200 triệu" (writing-plan:212, README §5.2) | 108,46/200 = 54,2% là phép chia thẳng. Sau Glamsterdam block tính riêng phần thực thi và phần trạng thái rồi lấy số lớn hơn (`../E2-sepolia/raw/eip-excerpts.txt:11`). Đợt ngày 2: trạng thái 93,1 triệu (46,6%), thực thi 15,3 triệu (7,7%) (`round-txs.json`, khoá `derivedEip8037`) | Nếu cần một tỉ lệ: "its state part is about 47% of the block limit" |
| B8 | A4: `confirm` "lệch ≤ 3,6%"; nháp "chậm ~1,7 lần" (writing-plan:225, README §14.4) | `confirm` lệch tới **3,8%** (id rải, ngày 3) và 5,0% (id liền kề) (R:189–194). Nháp: ×0,87 ngày 1, **×1,79** ngày 2, **×1,65** ngày 3 (R:195). Gas id liền kề rẻ hơn 2,05–4,31 lần | "within 4%", "1.7 to 1.8 times on days with new certificates" |
| B9 | ZIP mỗi chi nhánh "2,2–3,8 MB" (writing-plan:227) | Chỉ ngày 1. Ngày 2: 3.128–5.251 KB; ngày 3: 3.329–4.864 KB (`D/a1-branches/archives.txt:2-4`) | "2.2–5.1 MB" |
| B10 | Struct trước fork 92.202 gas (writing-plan:208) | Phép trừ dùng nền của **lần publish đầu** (115.629). Với nền các đợt sau (64.339): **92.544** (R:92; `BR/2026-10-06T10-56-29-279Z/month.json`) | 92.500, nếu còn cần |
| B11 | RAM Sepolia: "1.083 mẫu, trung bình 1.568 MB", dòng > 3 GiB để trống (README:188-193) | File có 1.226 mẫu (gồm cả lúc đo tải): trung bình 1.579 MB. Chỉ trong 5 ngày: 1.067 mẫu, 1.560 MB. **Có 6 mẫu > 3 GiB** (R:153–154) | 1,56 GB trung bình, đỉnh 3.528 MB, 28% thời gian > 2 GiB |
| B12 | Ch4 `tab:tech` ghi Node.js 24.11.0 (`thesis/report/chapters/implementation.tex:115`) | Mọi số thời gian của bench đo trên **Node v22.15.0** (`D/phase1/prove.json`, `D/a2-tree-check/tree-check.json`) | `tab:env` phải ghi 22.15.0 cho bench |
| B13 | "vài ngày có 949 thu hồi" | Đúng **10 ngày cục bộ, 13 tới 22** (R:62); thửa cấp 949 ở ngày 14–22 (R:63). Trên Sepolia **không có ngày nào** (R:64) | EC8 trên Sepolia: 950 cả năm ngày |

### Mức C: không có file thô, chỉ còn trong văn bản

| # | Số | Nguồn duy nhất | Việc nên làm |
|---|---|---|---|
| C1 | Trần struct **316**; từ nhớ đã có **16.230** | `docs/superpowers/specs/2026-10-26-revocation-bitmap-design.md:84-86` (`estimateGas` + state override, 26/10) | 316 được suy lại độc lập (R:106). 16.230 không khớp hẳn: từ giao dịch thật ra 16.068 (R:103). Viết "about 16,000" |
| C2 | Hai giao dịch 989 thu hồi: 113.197.292 và 16.060.652 gas, block 11.997.307 và 11.997.308 | `docs/revocation-bitmap-explained.vi.md:130-131` | Đọc lại được từ chain theo số block. Đây là điểm đo **duy nhất** của đường "từ nhớ đã có" trên Sepolia, nên cần có file thô |
| C3 | Prove nguội 1.223 / 1.207 / 1.729 ms (writing-plan:188) | `docs/bench/2026-09-23-hcmc-scale-report.md:134` | Không dùng, hoặc đo lại |
| C4 | Server sinh proof đắt hơn "100–200 lần" (writing-plan:240 ghi ✅) | `docs/bench/2026-09-23-hcmc-scale-report.md:169-170` | Suy ra từ "~1–2 req/s" giả định. Không gọi là đo |
| C5 | "dựng lại 23 phút, ghi 4–5 GB mỗi lần" (writing-plan:230) | D72 | Ngoại suy; chỉ để giải thích thiết kế |
| C6 | `publishRoot` các lần sau, không thu hồi, trên Sepolia | Chưa có giao dịch nào trong bench. 167.737 là suy ra từ `estimateGas` 170.236 ngày 06/10 trên contract cũ (R:101). Kiểm chéo: 461.531 − 3 ô nhớ × 97.920 = 167.771 | Lần chạy EC1 sẽ cho số thật |
| C7 | p95 của prove | 10 vòng, nearest-rank: p95 = p99 = **max**; không lưu mẫu thô (`D/phase1/prove.json`) | Viết "p50 and maximum of 10 runs" |
| C8 | ~521 constraint mỗi tầng | Trước chỉ có trong D71. **Nay có file thô**: biên dịch `MerkleProof(24)` và `(25)` cho 12.505 và 13.026, hiệu **521** (`circom-constraints.txt`) | Dùng được |

---

## 2. Trả lời các điểm (a) tới (g)

**(a) Ngày 2 trên Sepolia.**

| Điều | Giá trị | Loại bằng chứng |
|---|---|---|
| Giao dịch, block, gas | `0x4b919c…d997`, 12119286, 108.449.483 | biên lai trên chain: `D/phase3-sepolia/round-gas.json:30` |
| 951 log = 1 `RootPublished` + 950 `PropertyRevoked` | | như trên; E2 đọc lại và tách theo event (`round-txs.json`) |
| 950 thu hồi | | **đọc được từ chain** |
| 2.994 chuyển nhượng, 950 cấp | | **chỉ từ phía server**: `D/phase3-sepolia/month.json:38-43` (harness) và `D/phase3-sepolia/backend.log:77-78` (log của server). Chain chỉ thấy một root, theo thiết kế. Bài nên nói "the server recorded" |

Gas ngày 2 thấp hơn 11.412 = 950 × 12: `detailHash` của ngày đó có một byte 0 trong calldata. Không phải sai số đo.

**(b) 535 / 476 s**: trung vị 5 ngày, gồm ngày 1. Xem B3. Bảng đủ: R:1–60 và `fig-day-by-step.csv`.

**(c) 92,5% hay 93%**: 92,48%. Xem B5.

**(d) A3**: cấu hình 591 thu hồi, 359 hoãn (`D/a3-draft-breakdown/draft-breakdown.json`, khoá `items`). Ba phần: chiếu root lúc nháp (`changeset.service.ts:247`), chiếu lại lúc `confirm` (`:532`), path cho từng bundle (`round-archive.builder.ts`). Tổng một ngày **như nhau** ở cả hai cấu hình, 55,4 s, vì chi phí theo số lá (4.894), không theo số đợt. Giả định: ms mỗi lá không đổi giữa đợt lớn và đợt nhỏ; chưa kiểm. Ngày không có cấp: ≈ 37 s (R:181).

**(e) Trần và cap**

| Mạng | Trần → cap | File thô | Cách đo |
|---|---|---|---|
| Cục bộ | 641 → 591 | `D/phase1/tests-blockchain.txt:126-128` | `estimateGas`. Có **22 giao dịch thật** cỡ 591 (15,41 triệu = 91,9% của 2^24; R:70, R:112) |
| Sepolia | 1.039 → 989 | `D/phase2/revocation-ceiling-sepolia.txt` | `estimateGas`, tìm nhị phân. Giao dịch thật lớn nhất trong bench: 950. Giao dịch 989 (26/10) chỉ còn trong văn bản (C2) |

**(f) Mainnet**: 545.406.014 gas × 0,049946 gwei = 0,02724 ETH × 2.042,975 USD = 55,65 USD (R:123). Nguồn giá: `D/phase2/feehistory-mainnet.json` (p50 của 1.025 block), `D/phase2/eth-usd.json`, `D/phase2/usd-rates.json` (13/11). Theo luật kiểu Sepolia: 22 × 108.458.610 gas → 0,11918 ETH → 243,48 USD (R:124). Cả hai là **suy ra**.

**(g) Phương án đã loại**

| Số | File nguồn | Đo bằng gì, khi nào, ở đâu | Tái lập hôm nay |
|---|---|---|---|
| 447.940 (447.939 tính lại) | `BR/2026-10-06-d82-pipeline/revocation-gas-post-glamsterdam.json` (thang 0–125) | `estimateGas`, 06/10, Sepolia sau fork, contract struct | Được: contract ở commit `75981fc^` |
| 447.950 (writing-plan:208) | `docs/bench/2026-10-06-hcmc-4.5M-attestation-report.md:206` | chính thang đo ở dòng trên, làm tròn; thang cho 447.939 | – |
| 316 | chỉ văn bản (C1) | `estimateGas` + state override, 26/10, Sepolia. Ngày 06/10 trần là **136**, vì khi đó block Sepolia chỉ 60,8 triệu (`maxRevocationsPerTx`, `blockGasLimit` trong file ở dòng trên). Trích 316 thì phải kèm "block 200 triệu" | Như trên |
| 2.453,2 triệu = 2.146.359.428 freeze + 306.819.834 publish | `BR/2026-09-29T10-28-23-951Z/month.json:13-14` | 22 ngày giao dịch thật trên mạng cục bộ, 29/09, trước fork, 4,5 triệu thửa, **3.300** thu hồi được publish (cap 150 mỗi ngày; R:119), không phải 20.890 | Được: `80d31a3^`, lệnh `bench:freeze-gas`. Chưa đo lại sau Glamsterdam |
| −87,5% | như trên | suy ra: 2.146,4 / 2.453,2 (R:116) | – |

---

## 3. Bảng số: giá trị đúng để trích

"Khớp" = trùng với brief và writing-plan. Dòng không ghi "Khớp" đã nêu ở mục 1.

### 3.1 Circuit và proof (Node v22.15.0, máy bench)

| Đại lượng | Giá trị | Loại | Nguồn | |
|---|---|---|---|---|
| Constraint ownership, mortgage | 6.741 + 7.529 = 14.270; 4 và 5 public; 54 private; 2^14 | đo | `D/phase1/circuits-compile.txt:11-12` | Khớp |
| Constraint transfer | 13.221 + 15.050 = 28.271; 7 public; 103 private; 2^15 | đo | `…:13` | Khớp |
| Mỗi tầng, mỗi đường | 521 | đo (hiệu hai lần biên dịch) | `circom-constraints.txt` | Khớp |
| Poseidon(2) / SHA-256(512 bit) | 517 / 62.528 | đo, biên dịch lại 18/12 | `circom-constraints.txt` | Khớp |
| Prove p50 | 783 / 680 / 1.143 ms | đo, 10 vòng | `D/phase1/prove.json` `circuits.*.proveMs` | Khớp |
| Prove max (ghi chú gọi là p95) | 1.265 / 837 / 1.227 ms | đo | như trên | C7 |
| Verify p50 (max) | 16 / 15 / 13 ms (20 / 20 / 31) | đo | `circuits.*.verifyMs` | Khớp |
| Cỡ proof | 724 / 723 / 722 B | đo | `proofBytes` | Khớp |
| zkey | 6.231.836 / 6.231.879 / 12.340.895 B | đo | `D/phase1/artifact-sizes.txt` | Khớp |
| wasm | 3.164.598 / 3.164.655 / 3.230.029 B | đo | như trên | Khớp |

### 3.2 Gas

| Đại lượng | Cục bộ | Sepolia | Nguồn | |
|---|---|---|---|---|
| Tổng tháng | 545.406.014 (22 ngày, 44 đợt) | 542.293.051 (5 ngày, 5 đợt) | `D/phase3-*/round-gas.json`; R:69, R:79 | Khớp |
| Một ngày | 24.767.189–24.804.560 | 108.449.483–108.460.907 | R:5–26, R:43–47 | Khớp |
| Đợt 591 / 359 / 358 thu hồi (trung vị) | 15.414.862 / 9.389.668 / 9.363.703 | – | R:70–72 | Khớp |
| Đợt 950 thu hồi | quá trần 641 | 108,45–108,46 triệu | R:74–78 | Khớp |
| Mỗi thu hồi, từ nhớ mới | 25.970,7 (suy ra từ hai cỡ đợt; `estimateGas` 25.960) | 113.991 (suy ra từ giao dịch thật) | R:73, R:102 | N2 |
| Mỗi thu hồi, từ nhớ đã có | 8.860 (ước lượng) | ≈ 16.068 (suy ra, C2) | `D/phase1/tests-blockchain.txt:128`; R:103 | N2 |
| Nền mỗi đợt | 66.200 (suy ra) | 169.411 (suy ra) | R:73, R:101 | Khớp (~66k) |
| Mọi thu hồi trong bench mở từ nhớ mới? | có, 20.890/20.890 | có, 4.750/4.750 | R:84–85 | trường hợp **đắt nhất** |
| Phí thật 5 đợt | – | 0,336326 ETH | R:79; `D/phase3-sepolia/balance.txt` | Khớp |

Gas deploy và từng thao tác: mục 5.

### 3.3 Quy mô và thời gian

| Đại lượng | Cục bộ | Sepolia | Nguồn | |
|---|---|---|---|---|
| Xếp hàng, trung vị ngày 2+ | 20,4 s | 20,3 s | R:34, R:55 | Khớp |
| Tạo nháp | 17,3 s | 17,3 s | R:35, R:56 | Khớp |
| Ký và chờ block | 12,0 s | 20,6 s | R:36, R:57 | B4 |
| `confirm` | 484,8 s (477,2–499,3) | 478,0 s (474,5–483,8) | R:37, R:58 | B3 |
| Cả ngày | 537,6 s (525,8–552,1) | 539,0 s (527,4–546,9) | R:38, R:59 | B3 |
| `confirm` trong cả ngày | 90,4% | 88,9% | R:39, R:60 | – |
| Mỗi thửa trong `confirm` | 107,831 ms: bundle 99,720; path 5,752; ZIP 2,359 | – | `D/phase3-hardhat/confirm-breakdown.txt:16-20` | Khớp |
| Nạp dòng / dựng cây / node | 962,1 s / 2.112,5 s / 15.750.005 | – | `D/phase3-hardhat/seed.json:7-10` | Khớp |
| CSDL sau khi nạp → sau tháng | 3.793 → 7.178 MB (archive 3.210; node 2.146; thửa 1.734) | – | `D/phase3-hardhat/db-size-{seed,after}.txt` | Khớp |
| Archive mỗi ngày | ≈ 146 MB (3.210/22, suy ra) | – | như trên | Khớp |
| RAM trung bình / đỉnh / > 2 GiB | 1.924 MB / 4.297 MB / 19,8%; 12 mẫu > 3 GiB | 1.560 MB / 3.528 MB / 28,1%; 6 mẫu > 3 GiB | R:151–154 | B11 |
| Nháp ngày 2 (A3) | 17,20 s; chiếu root 87,6–88,7%; đọc node 9,38 s, băm 5,79 s | – | `D/a3-draft-breakdown/draft-breakdown.json`; R:182 | Khớp |
| Nhập 1k / 10k / 50k dòng | khô 0,31 / 3,52 / 10,05 s; thật 0,71 / 10,38 / 108,65 s | – | `D/a5-import/timings.txt` | Khớp |
| Transaction ghi của `confirm` vượt trần | 325.889 ms so với 120.000, khi bảng bị phình | – | `D/a1-branches/attempt1-bloated/backend.log:85` | Khớp |
| Cây đúng sau 44 đợt (EC2) | dựng lại = root publish; 2.991/2.991; 209/209 trả 410 | (E2 lặp lại trên Sepolia: 2.997 và 203) | `D/a2-tree-check/tree-check.json`, `rebuild-compare.txt`, `rebuild.txt:951-952`; R:198 | Khớp |
| Cache root: p99 1.003 → 35 ms; 55,9 → 184,8 req/s | | ở 2,5 triệu thửa, 23–24/09 | `BR/2026-09-23T15-37-16-503Z`, `BR/2026-09-24T02-41-21-733Z` | Khớp; hai lần đo có 400 và 600 request |

### 3.4 Tải

Đủ 22 điểm ở `fig-latency-by-connections.csv`. 2.000 request mỗi điểm; client chạy **cùng máy** với server; giới hạn 60 request/phút được nâng lên để đo. Mọi số trong brief và README khớp. Hai chỗ dễ hiểu sai: route 304 **không được đo** ở 16 kết nối; `max` 1.602 ms ở Sepolia, 1 kết nối là lần đọc root đầu tiên.

---

## 4. Ba file CSV và cách vẽ

Sinh bằng `node make-figures.js`, không gõ tay: ba giá trị chỉ còn trong văn bản (113.197.292, 16.060.652, 316) cũng được script đọc ra từ file `docs/` và ghi `text only` ở cột `source`.

### 4.1 `fig-gas-by-revocations.csv`

Cột `series`, `network`, `revocations`, `gas`, `kind`, `source`. Các điểm **không cùng loại**, nên cách vẽ trung thực là:

1. **Một hình chỉ dùng `network = sepolia`** (cùng luật gas sau fork). Không trộn điểm cục bộ vào, vì cùng thao tác đắt gấp 4,4 lần ở Sepolia.
2. Đường "từ nhớ mới": tuyến tính qua n = 0 và **năm giao dịch thật** ở n = 950. Kiểm chéo: giao dịch 989 (26/10) lệch +291 nghìn gas so với đường, đúng phần của lần publish đầu (3 ô nhớ mới).
3. Đường "từ nhớ đã có": chỉ có **hai điểm** (n = 0 suy ra, n = 989 giao dịch thật chỉ còn trong văn bản). Phải ghi "interpolated between two points".
4. Đường struct: 11 điểm `estimateGas` từ 0 tới 125 đã trừ phần dư của ước lượng; đoạn 125 tới 316 là **ngoại suy**, vẽ nét đứt.
5. Kết mỗi đường bằng một dấu ở trần: 1.039 và 316. Chú thích: "the line ends where one transaction reaches the limit of 2^24 execution gas". Nếu vẽ thêm đường 200 triệu thì gọi là "block gas limit", không gọi là trần của giao dịch.
6. Dòng `network = local` để dành cho một hình hoặc bảng riêng ở 5.7 (luật mainnet): ở đó 2^24 đúng là trần của **tổng** gas, cắt đường "từ nhớ mới" ở 641.

### 4.2 `fig-latency-by-connections.csv`

Trục hoành nên để bốn mức cách đều (1, 4, 16, 50). Hình 5.6 dùng `network = sepolia`, `route = path`, ba đường p50, p95, p99, và một vạch ở 50 ms (ngưỡng EC9). Hai dòng `path_304`, 16 kết nối để trống, đừng nối qua.

### 4.3 `fig-day-by-step.csv`

27 dòng: 5 ngày Sepolia, 22 ngày cục bộ; cột giây theo bước, số đợt, số hồ sơ, gas. Cột chồng theo ngày của Sepolia là đủ. Ngày 1 phải có chú thích "no new certificates on day 1". Trên mạng cục bộ mỗi ngày là tổng của hai đợt.

---

## 5. Bảng gas theo khuôn IU-SmartCert (`PAPER_ALIGNMENT_NOTES.md` §4)

### Bảng A: từng thao tác

ETH và USD là **suy ra** từ cột cục bộ (luật mainnet ngày đo) ở 0,049946 gwei và 2.042,975 USD/ETH ngày 12/11 (R:203–218).

| Thao tác | Loại | Gas cục bộ | Gas Sepolia | ETH | USD | Đo hay suy ra |
|---|---|---|---|---|---|---|
| `RootRegistry` | deploy | 716.879 | 4.860.941 | 0,0000358 | 0,073 | đo cả hai |
| `Groth16VerifierOwnership` | deploy | 406.922 | 2.737.714 | 0,0000203 | 0,042 | đo cả hai |
| `Groth16VerifierMortgage` | deploy | 425.924 | 2.873.768 | 0,0000213 | 0,044 | đo cả hai |
| `Groth16VerifierTransfer` | deploy | 466.078 | 3.161.338 | 0,0000233 | 0,048 | đo cả hai |
| `LandRegistryVerifier` | deploy | 1.014.838 | 6.981.030 | 0,0000507 | 0,104 | đo cả hai |
| `registerAuthority` | giao dịch, một lần | 73.077 | 243.017 | 0,0000037 | 0,007 | đo cả hai |
| `grantRole` (attester) | giao dịch, một lần | 51.507 | 133.527 | 0,0000026 | 0,005 | đo cả hai |
| `publishRoot`, lần đầu | giao dịch | 115.651 | 461.531 | 0,0000058 | 0,012 | đo cả hai |
| `publishRoot`, các lần sau | giao dịch | 64.339 | ≈ 167.700 | 0,0000032 | 0,007 | cục bộ đo; Sepolia suy ra (C6) |
| `publishRootWithRevocations`, 591 | giao dịch | 15.414.862 | – | 0,00077 | 1,57 | đo |
| `publishRootWithRevocations`, 950 | giao dịch | quá trần | 108.460.895 | – | – | đo |
| `verifyOwnership` | gọi `view` | 255.216 | chưa đo | 0 khi gọi | 0 | ước lượng: gas nếu gọi trong giao dịch |
| `verifyMortgage` | gọi `view` | 262.041 | chưa đo | 0 khi gọi | 0 | như trên |
| `verifyTransfer` | gọi `view` | 267.065 | chưa đo | 0 khi gọi | 0 | như trên |

Nguồn cục bộ: `D/phase2/deploy-blocks.json` (7 block đầu, dòng 1–7), `D/phase1/gas-metrics.json`, `D/phase2/publish-random-roots.txt`, `D/phase3-hardhat/round-gas.json`. Nguồn Sepolia: `D/phase3-sepolia/deploy-gas.json`, `round-gas.json`, `genesis-tx.txt`.

### Bảng B: gas theo số thửa trong cây

| Số thửa | `publishRoot` lần đầu (cục bộ) | Dựng lại cả cây | Nguồn |
|---|---|---|---|
| 10 | 115.639 | chưa đo | `D/a6-attacks/round1-sign.txt:6` |
| 100.000, id liền kề | 115.651 | 37,2 s | `D/a4-n-independence/contiguous-100k/{genesis.txt,seed.json}` |
| 100.000, id rải | 115.651 | 102,8 s | `D/a4-n-independence/scattered-100k/…` |
| 4.500.000, id rải | 115.651 | 2.112,5 s; sau tháng 2.311,8 s | `D/phase3-hardhat/{genesis.txt,seed.json}`; `D/a2-tree-check/rebuild.txt` |

Gas không phụ thuộc số thửa; chênh 12 gas là một byte 0 trong root. Khuôn của bài báo dùng 1, 10, 100, 500, 1.000 bản ghi; các cỡ 1, 100, 500, 1.000 **không được đo**.

### Bảng C: circuit và proof

Lấy từ mục 3.1. Cột trình duyệt: không có số nào trong bench tháng 11.

### Số gas của hai bài báo được ghi trong repo

| Bài | Số | Nguồn trong repo |
|---|---|---|
| IU-TransCert, Table 2 | ≈ 2.015.000 gas cho cả 1 và 1.000 chứng chỉ | `PAPER_ALIGNMENT_NOTES.md:27` (ghi chép lại; không có PDF trong repo để kiểm) |
| IU-SmartCert, Table 1 | **không có số nào trong repo** | – |

---

## 6. Code có lệch so với lúc đo không

Lệnh: `git diff --stat 2b23bf0 -- blockchain web-app/backend/src web-app/frontend/src web-app/backend/prisma web-app/backend/scripts` (lưu ở `code-drift-since-2b23bf0.txt`), rồi đọc diff các file đụng tới phép đo.

**Chắc chắn còn đúng** (code không đổi):

- Constraint, cỡ artifact, thời gian prove và verify trên Node: `blockchain/circuits` không đổi; zkey vẫn là bản 23/09.
- Mọi số gas và trần: `blockchain/contracts` không đổi; `hardhat.config.ts` chỉ đổi một chữ trong comment.
- Chiếu root, path, tải của route proof và attestation: `src/tree`, `src/proof`, `changeset.service.ts` không đổi.
- Nhập CSV: `csv-row.ts` chỉ đổi comment.

**Có thể lệch nhẹ**, chưa đo lại:

| Số | Vì sao |
|---|---|
| Thời gian `confirm`, 99,7 ms mỗi bundle | `pdf.service.ts` bỏ ba dòng chữ, căn giữa phần đầu; ít việc hơn nên nếu lệch thì nhanh hơn chút |
| 37.991 B mỗi thửa trong ZIP, archive ≈ 146 MB/ngày, 2,2–5,1 MB mỗi chi nhánh | bundle bỏ `README.txt` (`issuance.service.ts`), còn 3 tệp |
| RAM | như trên |
| Lần đọc chain đầu tiên | `chain.service.ts` dùng provider thay cho ví; đường đọc và cache giữ nguyên |

`change_set_archives` có thêm hai cột (D92), không ảnh hưởng phép đo. Thay đổi ở frontend là giao diện, bench không đo. Máy hiện chạy Node v24.11.0, nên **mọi phép đo thời gian mới không so trực tiếp được** với số tháng 11.

---

## 7. Không xác minh được

1. 16.230 và 447.927 (`estimateGas` + state override, 26/10): không còn file thô.
2. Thời gian prove nguội; mẫu thô của 10 vòng prove.
3. Harness tháng đo (`bench-replay-month.ts`) đổi nhiều sau `2b23bf0` và chỉ được commit ngày 15/11 (`9122953`). Không có cách chứng minh bản chạy ngày 12/11 giống từng dòng; số liệu nó ghi thì khớp với biên lai trên chain và log của server.
4. 2.994 chuyển nhượng và 950 cấp mỗi ngày: không đọc được từ chain, chỉ có phía server ghi.
5. Phần dư 0,79% của `eth_estimateGas` là đặc điểm của node, được suy ra từ sáu giao dịch và khớp từng đơn vị; không đọc mã nguồn của node.
6. Nguyên nhân A3 chậm hơn tháng đo ở cùng ngày 1 (508,7 s so với 372,2 s): không có dữ liệu để tách.
