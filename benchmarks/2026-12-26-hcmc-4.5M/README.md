# Chi phí bằng tiền trong thesis có lẫn thiết kế cũ không, và lần đo lại 4,5 triệu thửa ngày 26/12/2026

**Trả lời: không lẫn.** Bốn dòng của Table 5.6 cũ (trang 78) dùng chung một lượng gas, 545.406.014, đo trên thiết kế bitmap ngày 12/11. Hôm
nay chạy lại trọn tháng đó bằng code đang commit và ra đúng 545.406.014. Từ 56 lên 1.337 USD (24 lần) là do **giá gas của mạng chính**
đổi từ 0,050 lên 1,200 gwei.

Bảng có một điểm yếu khác: bốn ngày đó là những ngày chạy benchmark, và 29/9 lại là ngày đắt nhất trong 116 ngày. Tính trên mọi ngày
từ 1/9 đến 25/12 thì một tháng tốn **142 USD ở mức giá trung vị**, từ 52 đến 1.464 USD. Tác giả đã chọn cách tính
này và Table 5.6 được sửa ngày 26/12 (mục 5).

## 1. Kiểm chứng bảng chi phí

Chi phí = gas × giá gas × giá ether. Chỉ gas phụ thuộc thiết kế. Bảng dùng một giá ether cố định, 2.042,975 USD (12/11).

| Ngày lấy giá | Giá gas (gwei) | Tính lại từ 545.406.014 gas | Trong bảng cũ | Nếu là thiết kế cũ, cùng tháng đó |
| --- | ---: | ---: | ---: | ---: |
| 29/9 | 1,200 | 0,654 ETH = 1.337 USD | 1.337 | 4.763 USD |
| 6/10 | 0,633 | 0,345 ETH = 705 USD | 705 | 2.513 USD |
| 12/11 | 0,050 | 0,027 ETH = 56 USD | 56 | 198 USD |
| 18/12 | 0,437 | 0,238 ETH = 487 USD | 487 | 1.734 USD |

**Vì sao dễ hiểu nhầm.** Ngày 29/9 và 6/10 đúng là hai ngày đo thiết kế cũ. Nhưng bảng chỉ lấy *giá gas trên thị trường* của hai ngày đó,
không lấy lượng gas đo được. Nếu lấy cả lượng gas thì hai dòng đã khác hẳn:

- 29/9 (khoá hồ sơ trên chuỗi): 2.453.179.262 gas, tức 6.014 USD chứ không phải 1.337.
- 6/10 (bản ghi thu hồi đầy đủ, chỉ vào sổ được 3.300 trên 20.890 thu hồi): 306.799.988 gas, tức 397 USD chứ không phải 705.

**Số của thiết kế cũ nằm ở đâu trong thesis.** Chỉ trong mục 5.5, và đều ghi rõ là phương án bị loại: hai dòng cuối của Table 5.5
("Rejected alternatives"), đường màu xám của Figure 5.5 và hai đoạn văn giải thích đi kèm.

**Chỗ chênh lớn thứ hai** là một ngày làm việc tốn 108,4 triệu gas trên Sepolia nhưng 24,8 triệu theo luật mạng chính. Cả hai cùng là
bitmap. Chênh vì Sepolia đã nâng cấp hồi tháng 10 và tính ô nhớ mới đắt hơn; thesis đã giải thích ở 5.5.

## 2. Giá gas thay đổi thế nào

Đọc mọi block của mạng chính từ 1/9 đến 25/12: 832.107 block, 116 ngày đủ. Giá của một ngày = trung vị base fee + trung vị tip.

| Mức | Giá gas (gwei) | Một tháng (ETH) | Một tháng (USD) |
| --- | ---: | ---: | ---: |
| Rẻ nhất (25/10) | 0,047 | 0,026 | 52 |
| 25% số ngày không quá | 0,084 | 0,046 | 93 |
| **Trung vị** | **0,127** | **0,069** | **142** |
| 75% số ngày không quá | 0,178 | 0,097 | 198 |
| 90% số ngày không quá | 0,327 | 0,178 | 364 |
| Đắt nhất (29/9) | 1,314 | 0,717 | 1.464 |

Chỉ bốn ngày vượt 1 gwei (28/9, 29/9, 3/12, 5/12), còn 94 trên 116 ngày dưới 0,2 gwei. Hôm nay (26/12, 05:28–08:54 UTC) là 0,092 gwei, tức
102 USD một tháng. Nếu nhân với giá ether của từng ngày thay vì giá cố định, trung vị là 137 USD, khoảng 47 đến 1.919 USD.

Bốn con số của bảng cũ lấy từ khoảng 3,4 giờ trong ngày, nên khác giá cả ngày: 29/9 là 1,200 so với 1,314; 18/12 là 0,437 so với 0,116.
Đọc lại đúng bốn khoảng đó cho kết quả khớp bảng cũ (lệch dưới 0,002 gwei).

## 3. Đo lại hôm nay so với 12/11

Cùng khối lượng việc: 4,5 triệu thửa, mỗi ngày 2.994 chuyển nhượng và 950 thu hồi, mỗi giấy bị thu hồi được cấp lại hôm sau. Mạng cục bộ
(luật gas của mạng chính) chạy 22 ngày, Sepolia chạy 5 ngày thật.

| | Cục bộ 12/11 | **Cục bộ 26/12** | Sepolia 12/11 | **Sepolia 26/12** |
| --- | ---: | ---: | ---: | ---: |
| Số đợt | 44 | **44** | 5 | **5** |
| Tổng gas | 545.406.014 | **545.406.014** | 542.293.051 | **542.293.051** |
| Gas một ngày (triệu) | 24,77–24,80 | **24,77–24,80** | 108,45–108,46 | **108,45–108,46** |
| Còn tồn trong hàng chờ | 0 | **0** | 0 | **0** |
| Một ngày làm việc, trung vị (giây) | 538 | **484** | 539 | **497** |
| – trong đó bước xác nhận | 485 | **433** | 478 | **444** |
| – trong đó ký và chờ block | 12,0 | **14,2** | 20,6 | **20,1** |
| RAM backend, trung bình / cao nhất (MB) | 1.924 / 4.297 | **1.763 / 3.545** | 1.579 / 3.528 | **1.697 / 3.613** |
| Cấp đường Merkle, 4 kết nối (yêu cầu/giây; p95) | 208; 22 ms | **247; 19 ms** | 216; 21 ms | **233; 21 ms** |

**Gas trùng tới từng đơn vị trên cả hai mạng. Thời gian nhanh hơn khoảng 8–10%.** Hôm nay chạy Node 24.11, tháng 11 chạy Node 22.15. Tôi chưa
chạy riêng để tách nguyên nhân, nên không nên viết "hệ thống nhanh lên". Các số thời gian trong thesis vẫn dùng được.

Các phép đo khác hôm nay:

- **Test tự động:** blockchain 184, backend 513, frontend 421, tất cả đạt. (Lần đầu backend có 7 test quá thời gian vì tôi chạy ba bộ cùng lúc;
  chạy riêng thì đạt hết.)
- **Kiểm cây:** mỗi mạng lấy mẫu 3.200 thửa rồi tính lại gốc và so với gốc trên chuỗi. Cục bộ: 3.185 đường dẫn đúng, 15 thửa đã thu hồi bị
  từ chối. Sepolia: 3.197 đúng, 3 bị từ chối. Không thửa nào sai.
- **Kiểm một proof trong giao dịch:** 255.216 / 262.017 / 267.089 gas (ownership / mortgage / transfer), như thesis ghi (255 đến 267 nghìn).
- **Tạo proof trong Node:** 610 / 578 / 967 ms.
- **Triển khai năm contract:** 3.030.641 gas cục bộ, đúng như Table 5.5. Trên Sepolia 20.614.779, ít hơn bảng 12 gas vì một địa chỉ contract lần
  này có một byte bằng 0.

## 4. Thiết kế cũ và mới trên cùng một tháng

Phát lại đúng 20.890 thu hồi trong 22 ngày đó lên contract cũ và contract hiện tại, theo luật gas của mạng chính (`scripts/replay-gas.js`).

| | Bản ghi thu hồi đầy đủ (cũ) | Bitmap (hiện tại) |
| --- | ---: | ---: |
| Số đợt một tháng | 154 (tối đa 150 thu hồi mỗi đợt) | 44 (tối đa 591) |
| Gas một tháng | 1.943.142.550 | 545.406.002 |
| Tiền ở mức giá trung vị | 505 USD | 142 USD |
| Gas mỗi thu hồi trên Sepolia (ước lượng hôm nay) | 447.940 | 114.894 |

Vậy bạn nhớ đúng: đổi sang bitmap làm chi phí giảm **3,56 lần**. Thiết kế khoá hồ sơ trên chuỗi còn tốn thêm 97,6 triệu gas mỗi ngày.

## 5. Đã sửa trong thesis (26/12)

Table 5.6 giờ ghi giá của 116 ngày (rẻ nhất, trung vị, 90%, đắt nhất) thay cho bốn ngày, và mục 6.3 ghi 142 USD ở mức trung vị, 1.464 USD ở ngày
đắt nhất. Câu trước, câu sau: [`thesis/notes/rev-truoc-sau-2026-12-26.md`](../../thesis/notes/rev-truoc-sau-2026-12-26.md).

## 6. Điều kiện đo và sự cố

- **Code:** commit `6791a36`, chạy trên một bản sao riêng. Bản sao khác bản commit ở bốn file công cụ, xem `scripts/copy-only.patch`; contract,
  circuit, backend và cách chọn thửa không đổi.
- **Máy:** AMD Ryzen 7 6800HS, 15 GB RAM, Windows 11, Node 24.11.0, PostgreSQL 16 trong Docker, cắm điện.
- **Hai lần chạy Sepolia đầu bị ngắt vì mất mạng**, ở ngày 2 và ngày 3. Kết nối từ laptop tới cục phát Wi-Fi cũng rớt, trên cả hai mạng đã
  dùng, nên nhiều khả năng do Wi-Fi của máy. Các đợt đã lên chuỗi của hai lần đó cũng tốn đúng 108.460.895 và 108.449.483 gas
  (`data/attempt-1`, `data/attempt-2`). Số Sepolia ở mục 3 là của lần thứ ba, chạy lại từ đầu trên dữ liệu mới và đi trọn 5 ngày. Công cụ được
  thêm phần tự thử lại; lần này nó chỉ phải nối lại một lần, trong ngày 1.
- **Dữ liệu không hỏng khi mất mạng:** ở lần thứ hai, đợt đã lên chuỗi thì backend mất mạng và báo 503. Bản nháp cùng 2.994 hồ sơ vẫn còn
  nguyên để xác nhận lại. Ở lần thứ ba, backend mất mạng 5 lần lúc đo tải và kiểm cây mà vẫn trả lời đủ mọi yêu cầu.
- **Lỗi nhỏ trong repo, chưa sửa:** trên Node 24 và Windows, `blockchain/scripts/tools/signRoot.ts` và `blockchain/scripts/chain/deploy.ts` làm xong việc
  rồi mới sập lúc thoát, nên lệnh báo lỗi dù giao dịch đã thành công. Chờ 300 ms trước `process.exit` là hết (thử 8/8 lần).
- **Phí Sepolia** lần này đặt cố định 0,1 gwei để đỡ tốn ether thử nghiệm (0,054 ETH cho 5 ngày), nên không so được với 0,336 ETH của tháng 11.
  Cả ba lần chạy trong ngày tốn 0,52 ETH thử nghiệm.
- **Contract đo trên Sepolia** (tách khỏi bản triển khai của thesis): `RootRegistry` ở `0x1A98D9EF75fb28CdF617370888aeF832c67b21eC`.

## 7. Giới hạn

- Chi phí bằng tiền là **số tính ra**, chưa có giao dịch nào trên mạng chính. Nó theo luật gas hiện tại; nếu mạng chính nâng cấp như Sepolia
  thì gấp khoảng 4,4 lần.
- 116 ngày chưa đủ để nói về cả năm.
- Hôm nay không đo lại: số ràng buộc của circuit, thời gian tạo proof trong trình duyệt, trần số thu hồi mỗi đợt, dựng lại toàn bộ cây, chia hồ
  sơ theo 38 chi nhánh, tốc độ nhập CSV. Các số đó trong thesis vẫn là của tháng 11 và 12.

## 8. Dữ liệu và cách chạy lại

| Muốn xem | File |
| --- | --- |
| Giá gas từng ngày, chi phí từng ngày | `data/gas-price/daily.csv`, `month-cost.csv`, `month-cost-summary.json` |
| Giá gas thô của từng block | không lưu ở đây; `scripts/mainnet-gas-history.mjs` đọc lại từ mạng chính |
| Tháng trên mạng cục bộ, gas từng đợt | `data/phase3-hardhat/month.json`, `round-gas.json` |
| 5 ngày trên Sepolia, mã giao dịch | `data/phase3-sepolia/month.json`, `round-gas.json`, `deployment.json` |
| So 12/11 với 26/12 | `data/compare.json` |
| Thiết kế cũ và mới | `data/gas-replay/` |
| Test, gas và thời gian của proof | `data/phase1/` |

```bash
node scripts/compare.mjs                                    # bảng ở mục 3
node scripts/mainnet-gas-history.mjs data/gas-price         # EXTEND=1: đọc tiếp tới block mới nhất
node scripts/month-cost.mjs data                            # bảng ở mục 2
W=<bản sao đã áp copy-only.patch> bash scripts/run-all.sh   # đo lại hai chặng, cần hai cơ sở dữ liệu mới sao từ land_registry_bench_final
```
