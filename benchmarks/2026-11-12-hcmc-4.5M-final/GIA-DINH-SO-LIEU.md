# Giả định số liệu TP.HCM cho đo kiểm và thesis (bản chốt 16/11/2026)

Tài liệu này chốt bộ số dùng cho bench và cho thesis: số nào có nguồn, số nào là giả định mô hình, và vì sao bộ tham
số đã đo (12–15/11) không cần chạy lại. Nguồn tra cứu ban đầu là bản tổng hợp "Tham số quy mô và biến động GCN – TP.HCM
mới" (16/11, do tác giả cho một AI tìm kiếm lập). Năm nguồn chính và một nguồn giải thích con số 2,5 triệu đã được mở
lại và đối chiếu câu trích ngày 16/11.

## 1. Kết luận

- **Giữ nguyên bộ tham số bench:** 4.500.000 bản ghi; mỗi tháng 65.868 chuyển nhượng + 20.890 thu hồi + 20.890 cấp
  mới; 22 ngày làm việc. Không cần chạy lại phép đo nào.
- **Workload của bench đúng bằng số của Sở chia theo tháng.** Báo cáo 5 tháng đầu 2026 của Sở Nông nghiệp và Môi trường
  TP.HCM (S7): 329.343 hồ sơ đăng ký biến động / 5 = **65.868,6**; 104.452 giấy chứng nhận cấp mới / 5 = **20.890,4**;
  15 giấy cấp lần đầu / 5 = **3**. Đây chính là ba con số "thống kê TP.HCM" ghi ở đầu báo cáo bench 23/09, trước giờ
  chưa có link.
- **4,5 triệu có nguồn:** "hơn 4,5 triệu thửa đất trong cơ sở dữ liệu đất đai của TPHCM" (S2, 15/7/2026); số chính xác
  nhất là 4.630.623 thửa có dữ liệu không gian tính đến 5/10/2026 (S1).
- **2,5 triệu không phải tổng số thửa:** đó là "khoảng 2,5 triệu thửa đất có trong cơ sở dữ liệu nhưng chưa đúng – đủ –
  sạch – sống", tức phần phải làm sạch (S5, 29/4/2026).
- **Tổng số giấy chứng nhận đã cấp không được công bố.** Thesis nêu số thửa (có nguồn) và nói rõ mô hình dùng một bản ghi
  cho mỗi thửa.

## 2. Số có nguồn (đã mở trang gốc ngày 16/11)

| Mã | Đại lượng | Giá trị | Kỳ / thời điểm | Nguồn | Câu trích |
| --- | --- | --- | --- | --- | --- |
| S2 | Thửa trong CSDL đất đai | hơn 4,5 triệu; còn ~459.000 thửa (10,1%) chưa lập CSDL | 15/7/2026 | [SGGP, 15/07/2026](https://www.sggp.org.vn/tphcm-tap-trung-hoan-thanh-co-so-du-lieu-ve-dat-dai-phuc-vu-nguoi-dan-post862466.html), Phó Giám đốc Sở NN-MT | "hiện nay thống kê có hơn 4,5 triệu thửa đất trong cơ sở dữ liệu đất đai của TPHCM" |
| S1 | Thửa có dữ liệu không gian; có dữ liệu thuộc tính | 4.630.623; 3.805.726 | đến 5/10/2026 | [Thanh Niên, 08/10/2026](https://thanhnien.vn/tphcm-uu-tien-xu-ly-ho-so-dat-dai-ton-dong-keo-dai-185261008175753667.htm), Giám đốc VPĐKĐĐ TP.HCM | "tính đến thời điểm ngày 5.10 đã có 4.630.623 thửa đất" |
| S7 | Hồ sơ đăng ký, cấp GCN đã giải quyết | 348.019 | 5 tháng đầu 2026 | [Znews (Tiền Phong), 12/06/2026](https://znews.vn/so-luong-so-do-cap-lan-dau-o-tphcm-giam-manh-post1659187.html), báo cáo của Sở NN-MT | "tổng số hồ sơ đăng ký, cấp giấy chứng nhận được giải quyết đạt 348.019 hồ sơ" |
| S7 | Trong đó đăng ký biến động | 329.343 | như trên | như trên | "có 329.343 hồ sơ đăng ký biến động đất đai" |
| S7 | Giấy chứng nhận cấp mới; trong đó lần đầu | 104.452; 15 | như trên | như trên | "Số giấy chứng nhận cấp mới đạt 104.452 trường hợp"; "chỉ có 15 trường hợp cấp giấy chứng nhận lần đầu" |
| S7 | Căn nhà dự án được cấp GCN | 18.661 | như trên | như trên | "trong 5 tháng đầu năm, TP.HCM đã cấp giấy chứng nhận cho 18.661 căn nhà" |
| S6 | GCN cấp năm 2025 = lần đầu + đăng ký biến động + người mua nhà dự án | 885.760 = 966 + 827.234 + 57.560 | năm 2025 | [Pháp Luật TP.HCM, 10/01/2026](https://plo.vn/tphcm-tap-trung-thao-go-dut-diem-cac-du-an-ton-dong-day-nhanh-cap-giay-chung-nhan-quyen-su-dung-dat-post890820.html), báo cáo tổng kết của Sở NN-MT | "đăng ký biến động nhà đất cho tổ chức và cá nhân là 827.234 Giấy chứng nhận" |
| S9 | Hồ sơ VPĐKĐĐ giải quyết | 549.636 lũy kế; 68.019 trong một tháng | 1/1–10/8/2026; 10/7–10/8/2026 | [SGGP Đầu Tư Tài Chính, 30/08/2026](https://dttc.sggp.org.vn/tphcm-gia-tri-bat-dong-san-the-chap-chuyen-nhuong-8-thang-hon-2-trieu-ty-dong-post137120.html) | "Lũy kế từ đầu năm đến 10-8 giải quyết 549.636 hồ sơ" |
| S5 | Thửa có trong CSDL nhưng phải làm sạch | khoảng 2,5 triệu | kế hoạch 4/2026 | [Thanh Niên, 29/04/2026](https://thanhnien.vn/cong-an-tphcm-se-xac-minh-chu-su-dung-hang-trieu-thua-dat-185260428214243224.htm) | "khoảng 2,5 triệu thửa đất có trong cơ sở dữ liệu nhưng chưa "đúng - đủ - sạch - sống"" |

Kiểm chéo trong S7: 348.019 − 329.343 = 18.676 = 18.661 căn nhà dự án + 15 giấy lần đầu. Ba con số của bài khớp nhau.

## 3. Từ số có nguồn sang tham số bench

| Tham số bench | Giá trị | Lấy từ | Cách hệ thống mô hình | Vì sao là cận trên |
| --- | --- | --- | --- | --- |
| Bản ghi ban đầu (`COUNT`) | 4.500.000 | S2 (hơn 4,5 triệu thửa); S1 (4.630.623) | Mỗi thửa một giấy, mỗi giấy một lá | Số giấy thật không công bố; chi phí một ngày không phụ thuộc cỡ sổ (đo ở A4: 100 nghìn so với 4,5 triệu) |
| Chuyển nhượng mỗi tháng (`TRANSFERS`) | 65.868 | S7: 329.343 / 5 | **Mọi** hồ sơ biến động được coi là chuyển nhượng | Chuyển nhượng là thao tác đắt nhất (có ZK proof ở quầy, có bộ hồ sơ PDF cho chủ mới); hồ sơ biến động thật gồm cả loại rẻ hơn |
| Thu hồi mỗi tháng (`REVOCATIONS`) | 20.890 | S7: 104.452 / 5 | **Mọi** giấy cấp mới được coi là cấp lại: thu hồi giấy cũ rồi cấp giấy mới với mã mới | Thu hồi là thao tác duy nhất tốn gas theo từng hồ sơ; trong 104.452 giấy có 18.676 giấy không thay giấy nào (nhà dự án, lần đầu) |
| Cấp mới mỗi tháng | 20.890 (bench cấp 19.941 vì ngày 1 chưa có) | như trên | Giấy thay cho giấy bị thu hồi hôm trước | — |
| Ngày làm việc (`DAYS`) | 22 | giả định | 2.994 chuyển nhượng + 950 thu hồi + 950 cấp mới mỗi ngày | — |

Tải của bench so với thực tế:

| | Mỗi tháng | Mỗi ngày (22 ngày) |
| --- | --- | --- |
| Bench: thao tác ghi | 65.868 + 20.890 + 20.890 = 107.648 | 4.894 |
| Bench: bộ hồ sơ phải dựng (chuyển nhượng + cấp mới) | 86.758 | 3.944 |
| S7, 5 tháng đầu 2026: hồ sơ giải quyết | 69.604 | 3.164 |
| S6, năm 2025: giấy chứng nhận | 73.813 | 3.355 |
| S9, đến 10/8/2026: hồ sơ (cao nhất tìm được) | 74.984 | 3.408 |

Bench xử lý số thao tác bằng **1,44–1,55 lần** số hồ sơ thật mỗi ngày, vì các giấy cấp mới vốn đã nằm trong số hồ sơ biến
động nhưng bench tính thêm thành thu hồi và cấp mới riêng. Số bộ hồ sơ bench dựng mỗi ngày (3.944) cũng cao hơn số hồ sơ
thật cao nhất (3.408).

## 4. Giả định mô hình (không có nguồn, phải nói rõ trong thesis)

1. **Mỗi thửa một giấy chứng nhận.** Thực tế lệch theo ba hướng: căn hộ chung cư (nhiều giấy trên một thửa), một giấy cấp
   cho nhiều thửa, và thửa chưa được cấp giấy. Tổng số giấy đã cấp không được công bố. Bản tổng hợp ước 3,1–4,5 triệu; đó
   là ước tính yếu, không trích vào thesis như số liệu.
2. **Mọi hồ sơ biến động là chuyển nhượng.** Không nguồn nào tách biến động theo loại.
3. **Mọi giấy cấp mới là thu hồi + cấp lại.** Bài báo không định nghĩa "cấp mới". Suy ra từ S7: 104.452 − 18.676 = 85.776
   giấy (17.155 mỗi tháng) được in mới do biến động; phần này gồm cả chuyển nhượng có in giấy mới, mà hệ thống coi là
   chuyển nhượng thường. Vậy 20.890 thu hồi mỗi tháng là cận trên.
4. **22 ngày làm việc, tải chia đều.** Không có nguồn về ngày cao điểm. Một ngày của bench xử lý xong trong 7–9 phút,
   nên còn dư địa lớn cho ngày cao điểm.
5. **Thế chấp và xoá thế chấp không được mô hình.** Các nguồn không nói "đăng ký biến động" có gồm thế chấp hay không.

## 5. Độ nhạy (suy ra từ số đã đo, không phải phép đo mới)

| Kịch bản | Mỗi ngày | So với bench đã đo |
| --- | --- | --- |
| Cao nhất về số hồ sơ (S9: 74.984 mỗi tháng) | 3.408 hồ sơ | Bench dựng 3.944 bộ hồ sơ mỗi ngày: đã bao |
| Thu hồi theo suy ra từ S7 (17.155 mỗi tháng) | 780 thu hồi | Bench 950 mỗi ngày: đã bao |
| Cực đoan: một nửa biến động là thu hồi + cấp lại (33.000 mỗi tháng, tỉ lệ này không có nguồn) | 1.500 thu hồi | Gas tuyến tính theo số thu hồi (§5.2 README): ~39 triệu gas mỗi ngày theo luật hiện tại của mainnet (3 đợt, cap 591), ~0,043 ETH ≈ 88 USD mỗi tháng ở giá 12/11; ~171 triệu gas mỗi ngày theo luật như Sepolia (2 đợt, cap 989), ~0,19 ETH ≈ 384 USD mỗi tháng |
| Sổ nhỏ hơn (ví dụ 4,0 triệu bản ghi) | — | Không đổi: `confirm` và gas không phụ thuộc cỡ sổ (A4) |

Không gian mã thửa: mỗi năm dùng thêm 20.890 × 12 ≈ 250.700 mã mới; còn 16.777.215 − 4.500.000 ≈ 12,3 triệu mã, đủ khoảng
49 năm. Mục "sức chứa 2^22, 2^23" của bản tổng hợp không áp dụng, vì cây ở đây sâu 24.

## 6. Cách viết trong thesis

- **Trích như số công bố (kèm `\cite`):** hơn 4,5 triệu thửa trong CSDL đất đai (S2); 4.630.623 thửa đến 5/10/2026 (S1);
  329.343 hồ sơ đăng ký biến động và 104.452 giấy chứng nhận cấp mới trong 5 tháng đầu 2026 (S7); 885.760 giấy năm
  2025 (S6, để đối chứng).
- **Ghi là số suy ra:** khoảng 66.000 hồ sơ biến động và 21.000 giấy cấp mới mỗi tháng (chia 5 tháng).
- **Ghi là giả định của mô hình:** năm mục ở §4.
- **Không đưa vào:** ước tính 4,0 triệu giấy; cách chia 35.000 chuyển quyền / 33.000 biến động khác (dựa trên số 313.049
  mà bài S1 không ghi kỳ); tỉ trọng chuyển nhượng, tặng cho, thừa kế.
- **Câu cần tránh:** "66.000 changes of holder" (nguồn nói hồ sơ biến động, không riêng sang tên) và "21.000 replacement
  certificates" (nguồn nói giấy cấp mới). Hai câu ở Chương 1 đã được sửa theo hướng này ngày 16/11.

## 7. Điểm lệch tìm thấy khi đối chiếu bản tổng hợp

| Chỗ | Bản tổng hợp ghi | Trang gốc |
| --- | --- | --- |
| S5 | 2.494.709 thửa; 447.811 thửa; ngày 28/4/2026 | Chỉ có "khoảng 2,5 triệu" và "gần 450.000"; đăng 29/04/2026. Hai số chính xác không có trong bài |
| S1, số 313.049 hồ sơ tạo nguồn thu | "có thể là 9 tháng 2026" | Bài không ghi kỳ. Ước tính 35.000 chuyển quyền mỗi tháng vì vậy không dùng |
| S6, S7 | Phạm vi "TP.HCM mới" | Hai bài không nói rõ địa giới trước hay sau sáp nhập. S7 là số năm 2026 nên là TP.HCM mới; S6 (năm 2025) chưa rõ nửa đầu năm có gồm hai tỉnh cũ không |
| S7 so với S6 | 57.560 giấy cho người mua nhà dự án năm 2025 | S7 ghi 55.303 căn nhà dự án thương mại năm 2025: hai định nghĩa khác nhau |
| Bài SGGP 06/07/2026 (1,7 triệu + 2,7 triệu thửa, ghi trong ghi chú cũ) | — | Chưa mở lại; S2 không có hai số này. Không dùng |

Các nguồn S3, S4, S8, S10–S16 của bản tổng hợp chưa được mở lại. Thesis không cần chúng.

## 8. Câu hỏi còn mở (không chặn việc viết)

1. "Đăng ký biến động" trong báo cáo của Sở có gồm đăng ký thế chấp và xoá thế chấp không?
2. "Giấy chứng nhận cấp mới" gồm những thủ tục nào (cấp đổi, tách thửa, chuyển nhượng có in giấy mới)?
3. Số tách theo loại biến động: chỉ có trong báo cáo tổng kết của Văn phòng Đăng ký đất đai TP.HCM, phải xin qua yêu
   cầu cung cấp thông tin. Nếu không có, thesis nêu ở phần giới hạn.
