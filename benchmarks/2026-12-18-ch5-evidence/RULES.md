# Luật chung cho mọi subagent thu bằng chứng Chương 5 (18/12/2026)

1. Không commit. Không sửa `thesis/report/`. Không sửa code sản phẩm (`blockchain/{circuits,contracts,shared}`, `web-app/*/src`). Script mới chỉ đặt trong thư mục bằng chứng của mình.
2. Không chạy `circuits:setup`, `prisma migrate reset`, `docker compose down -v`, `rm -rf`. Cần CSDL trống thì `createdb` CSDL mới rồi `prisma migrate deploy`. Cần ghi vào CSDL bench thì nhân bản (`createdb -T`) và chỉ ghi vào bản nhân. Không sửa CSDL `land_registry` và các CSDL `land_registry_bench*` gốc.
3. Không in hay ghi ra file bất cứ giá trị nào của `.env` (khoá, URL RPC có API key, GOV_API_KEY, chuỗi kết nối riêng) và không ghi `secret.json`, giá trị `ownerSecret`, khoá đơn vị. Bundle có secret để ở scratchpad ngoài repo. Trước khi xong: quét mọi file output của mình với các giá trị trong ba file `.env` (script đọc giá trị rồi so, không in giá trị) và với các secret đã dùng.
4. Trên Sepolia chỉ đọc (`eth_call`, `eth_getLogs`, receipt, block). Không gửi giao dịch nào.
5. Mỗi khẳng định kèm file và dòng (hoặc lệnh và output thô đã lưu). Không chắc thì ghi "không xác minh được", không đoán.
6. Không sửa `blockchain/deployments/*.json` đang có. Cần contract khác thì tạo file mới `blockchain/deployments/<tên-tạm>.json`, đặt `CHAIN_NETWORK=<tên-tạm>` (loader đọc đúng tên file), và xoá file tạm khi xong. Ngoại lệ: `localhost.json` được `deploy:localhost` ghi đè, nên sao lưu trước và trả lại sau.
7. Chỉ dừng tiến trình do mình khởi động (theo PID). Trả máy sạch: không để lại backend, node hay CSDL tạm (trừ CSDL được bảo giữ).
8. Đừng tin README hay ghi chú: mở file thô, hoặc chạy lại.
