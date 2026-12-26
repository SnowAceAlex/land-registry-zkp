# E4: phép đo còn thiếu (EC9 trên cây, EC7, EC4, EC5)

Chạy 19/12/2026, 08:32–09:26, một mình trên máy (Ryzen 7 6800HS, 16 luồng, 15 GB RAM, Windows 11, Node v24.11.0, PostgreSQL 16.15). Không gửi giao dịch Sepolia nào. Các CSDL bản nhân đã xoá.

## 1. Việc trên cây trong một ngày làm việc, 4,5 triệu thửa (EC9)

Cách đo: `scripts/run-tree-day.sh` nhân bản CSDL bench, chạy đủ ngày 1, xếp hàng ngày 2, rồi lập và xác nhận ngày 2 thành **một** đợt (cap 989, như trên Sepolia), ba lượt, mỗi lượt trên một bản nhân mới. `scripts/tree-day.cjs` bọc đồng hồ quanh các hàm thật của back end. Mạng cục bộ; root được publish không kèm danh sách thu hồi (luật gas cục bộ chặn ở 641), việc trên cây không đổi.

Đợt: 2.994 chuyển nhượng, 950 thu hồi, 950 cấp; 60.421 node ghi, 2.378 node xoá; sau đợt có 4.499.050 bản ghi ISSUED.

| Giây | Lượt 1 | Lượt 2 | Lượt 3 |
|---|---|---|---|
| Đọc bản ghi và băm lá, lúc nháp + lúc xác nhận | 3,77 | 4,14 | 3,83 |
| Chiếu root lúc nháp | 11,59 | 11,85 | 11,21 |
| Chiếu lại root lúc xác nhận | 10,96 | 10,69 | 11,75 |
| 3.944 Merkle path (lấy tuần tự) | 34,52 | 31,63 | 31,52 |
| Dựng câu lệnh ghi | 0,07 | 0,07 | 0,07 |
| **Tính toán, gồm băm lá** | **60,9** | **58,4** | **58,4** |
| Ghi node (đo riêng, chạy lại cùng câu lệnh) | 7,38 | 3,76 | 3,91 |
| **Tất cả** | **68,3** | **62,1** | **62,3** |

- Không tính băm lá: 57,2 / 54,2 / 54,6.
- Chiếu root và lấy path đều gồm thời gian đọc node từ PostgreSQL; không tách được phần băm thuần.
- Cả đợt (nháp + xác nhận): 456 / 450 / 458 giây. Transaction ghi của `confirm`: 34,0 / 36,9 / 41,3 giây, trần 120.
- Lượt 1 chậm hơn vì là lượt đầu sau khi khởi động. Chỉ ba lượt, không có khoảng tin cậy.

Nguồn: `tree-day/run-{1,2,3}.json`.

## 2. Tạo proof trong Chrome (EC7)

Chrome 159 thật, bản build của hai cổng, contract bench trên Sepolia. "Nguội" là hồ sơ trình duyệt mới; năm lượt sau dùng lại trang. Đơn vị ms.

| Proof | Tạo proof: nguội / trung vị 5 lượt sau / chậm nhất | Từ lúc bấm tới khi có kết quả: nguội / trung vị / chậm nhất |
|---|---|---|
| Sở hữu | 1.305 / 1.217 / 1.356 | 1.887 / 1.365 / 1.887 |
| Sạch quyền | 1.239 / 1.120 / 1.440 | 1.368 / 1.378 / 1.892 |
| Chuyển nhượng (quầy) | 2.082 / 1.974 / 2.082 | 2.898 / 2.426 / 2.898 |

- File khoá tải từ `localhost`. Qua Internet lần đầu chậm hơn: proof chuyển nhượng cần 15,57 MB (zkey + wasm), ở 20 Mbit/s là khoảng 6,2 giây (suy ra, chưa nén).
- Một máy, một trình duyệt, một thửa cho hai loại đầu; sáu thửa khác nhau ở quầy.

Nguồn: `browser/browser-proofs.json`.

## 3. Request của từng trang (EC4, EC5)

| Trang | Request ngoài file tĩnh | Tìm secret và trường ẩn |
|---|---|---|
| Kiểm proof, hai lượt "Valid (Accepted)" | 7 `eth_call` tới node công khai mỗi lượt; **0** tới registry server; **0** giao dịch; 2,4 giây | – |
| Tạo proof (sở hữu; sạch quyền) | `GET /api/proof/:id`, `GET …/attestation`, 3 `eth_call`; không có thân request nào gửi tới server | secret: 0; địa chỉ, số phát hành, số vào sổ: 0 |
| Quầy, 6 hồ sơ | route của cổng cơ quan; thư viện ví gửi dữ liệu sử dụng tới `pulse.walletconnect.org` và đọc cấu hình ở `api.web3modal.org` | secret người bán: 0; secret người mua: chỉ trong `POST /api/transfers` |

- Không tìm theo giá trị được cho các trường là mã ngắn (loại đất, thời hạn, tình trạng, hình thức). Nhưng hai trang người dân không gửi thân request nào tới server và đường dẫn chỉ có mã thửa.
- Secret người mua cũng nằm trong **câu trả lời** của `POST /api/transfers/preview`, vì server cấp nó (đúng thiết kế).

Nguồn: `browser-verify/browser-proofs.json` (kiểm proof), `browser/browser-proofs.json` (tạo proof, quầy).

## 4. Proof thật bị báo "Invalid (Rejected)" ngay sau khi tạo

Ở lượt đo đầu, proof sạch quyền được kiểm ngay sau khi tạo và trang từ chối: bốn bước đầu đạt, bước "Smart contract confirms" hỏng (`browser/verify-mortgage.png`). Gọi lại contract tại các block quanh lúc ký (`scripts/fresh-attestation-sepolia.cjs`, chỉ đọc): cả hai proof bị `InvalidAttestation` ở mọi block trước lúc ký, và hợp lệ từ block kế tiếp (`browser/fresh-attestation-sepolia.csv`). Đợi 20 giây rồi kiểm thì được chấp nhận. Đây là giới hạn tác giả đã chấp nhận ngày 18/12 (giữ 600 giây).

`browser/verify-ownership.png` chụp khi các bước còn đang chạy; không dùng ảnh đó.

## 5. Chỗ phải biết khi chạy lại

- CSDL bench tháng 11 thiếu migration `d92_archive_expiry_ack`; script tự chạy `prisma migrate deploy` trên bản nhân.
- Trên Node 24 ở Windows, `sign:root` đổ lúc thoát (`Assertion failed … async.c, line 76`) sau khi đã publish, cả ba lần chạy riêng. Script xét dòng `BENCH_RESULT`, không xét mã thoát (`scripts/shim/pnpm.cmd`).
- `run-browser.sh` cần `WORK` (thư mục ngoài repo, có secret) và `PLAYWRIGHT`.
