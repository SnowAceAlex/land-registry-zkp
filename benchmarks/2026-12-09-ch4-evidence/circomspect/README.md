# circomspect trên sáu file circuit (13/12/2026)

Công cụ: circomspect 0.9.0 (Trail of Bits), cài bằng `cargo install circomspect`.
Lệnh (cwd `blockchain/`, commit `32b61c4` + cây làm việc ngày 13/12):

```bash
circomspect -L node_modules -l INFO circuits/common/leafHasher.circom circuits/common/merkleProof.circom \
  circuits/common/termCheck.circom circuits/ownership.circom circuits/mortgage.circom circuits/transfer.circom
```

Kết quả đầy đủ: `all-info.txt` (cả sáu template), `<c>-info.txt` (từng circuit chính).

## Tổng

| Mức | Số | Loại |
|---|---|---|
| error | 0 | — |
| warning | 3 | `Num2Bits` có thể aliasing (`termCheck.circom:47, 50, 53`) |
| note | 13 | phép toán trên phần tử trường có thể tràn |
| note | 5 | so sánh phần tử trường lớn hơn p/2 |

Không có cảnh báo signal thiếu ràng buộc (under-constrained) hay signal không dùng.

## Vì sao cả 21 mục đều vô hại

- **3 warning `Num2Bits`** (`RemainingTermCheck`): aliasing chỉ xảy ra khi số bit ≥ số bit của p (254 với BN254);
  ở đây `nBits = 64`, nên `Num2Bits(64)` ràng buộc đầu vào đúng vào [0, 2^64). Gợi ý `Num2Bits_strict` của công
  cụ áp dụng cho trường hợp ≥ 254 bit.
- **Ghi chú ở các vòng `for` (`ownership.circom:70`, `mortgage.circom:77`, `transfer.circom:118, 139`,
  `merkleProof.circom:48, 58`)**: là biến `var` lúc biên dịch (`i < levels`, `i++`), không phải signal.
- **`merkleProof.circom:63-66, 79`**: `pathIndices[i] * (pathIndices[i] - 1) === 0` là chính ràng buộc bit;
  `indexAcc` cộng 24 bit, nhỏ hơn 2^24, không tràn.
- **`termCheck.circom:62, 67, 71`**: `target = currentTimestamp + minRequiredRemainingTerm` < 2^65 vì hai số hạng đã
  bị chặn 64 bit; `effDeadline` chọn giữa hai giá trị < 2^65 với `isPerpetual` là bit; `GreaterEqThan(65)` so
  sánh đúng trong miền đó (comment trong file đã nêu lập luận này).

## Dùng ở đâu

Ch5 (EC13 / phân tích soundness): "a static analysis with circomspect reported no error and no
under-constrained signal; its three warnings concern 64-bit decompositions, far below the field size". Không
đưa vào Ch4 (Ch4 không có kết quả đánh giá).
