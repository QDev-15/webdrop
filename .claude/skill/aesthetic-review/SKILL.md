---
name: aesthetic-review
description: >-
  Đánh giá thẩm mỹ (UI) và trải nghiệm (UX) của giao diện dự án ForkLiftCall bằng cách đọc tĩnh
  mã Razor + CSS (không cần chạy app), chấm theo rubric và xuất báo cáo tiếng Việt có điểm số +
  bảng findings ưu tiên kèm file:line và đề xuất sửa. BẮT BUỘC dùng skill này mỗi khi người dùng
  nói tới: "review UI", "đánh giá thẩm mỹ / giao diện", "UI/UX", "giao diện có đẹp/ổn không",
  "layout có vỡ không", "màn hình trông kỳ/cùi", "kiểm tra responsive / mobile", "so với màn chuẩn
  khách", hoặc sau khi vừa sửa CSS/Razor và muốn biết chất lượng hình ảnh — kể cả khi họ không nói
  chữ "skill". Áp dụng cho cả WebApp (kiosk Caller/Receiver, Blazor WebAssembly) lẫn Admin (Blazor
  Server). Không dùng cho review bug logic/nghiệp vụ (đó là việc của /code-review).
---

# Aesthetic Review — Đánh giá thẩm mỹ UI/UX cho ForkLiftCall

Skill này giúp đánh giá **chất lượng hình ảnh và trải nghiệm** của giao diện, dựa trên việc đọc mã
nguồn (Razor component + CSS token), không chạy app. Mục tiêu không phải "bắt bug nghiệp vụ" (đã có
`/code-review`), mà trả lời câu hỏi: *giao diện có đẹp, nhất quán, dễ dùng, không vỡ trên mọi màn
hình, và tôn trọng bối cảnh kiosk cảm ứng song ngữ của khách hàng không?*

Luôn viết báo cáo bằng **tiếng Việt**.

## Vì sao dự án này cần review riêng (bối cảnh bắt buộc đọc trước khi chấm)

Đây không phải một web app thông thường. Ba ràng buộc dưới đây chi phối mọi nhận định — bỏ qua
chúng là chấm sai:

1. **Màn chuẩn của khách là 1280×800, chạy Edge kiosk mode trên máy tính bảng cảm ứng.** Đây là
   "sự thật gốc" (ground truth): nếu một thay đổi làm xấu đi màn 1280×800 thì đó là lỗi nghiêm
   trọng, dù màn khác có đẹp lên. Khi đề xuất responsive, luôn giữ **giá trị `max` của `clamp()`
   bằng đúng giá trị hiện tại ở 1280×800** để màn chuẩn không đổi một pixel.
2. **Song ngữ Nhật (`ja`) / Việt (`vi`).** Nhãn tiếng Việt (vd "ĐANG CHẠY", "Lấy vật liệu trả về")
   **dài hơn** tiếng Nhật nhiều. Rất nhiều lỗi vỡ layout chỉ xuất hiện ở `vi`. Luôn chấm với **ngôn
   ngữ dài hơn** (vi) làm trường hợp xấu nhất, không chỉ nhìn `ja`.
3. **Thiết bị cảm ứng, người vận hành đứng xa / đeo găng.** Chữ phải đọc được từ xa, vùng chạm phải
   đủ lớn (≥44px), thao tác nguy hiểm (hủy, đổi trạng thái thang) dùng nhấn-giữ. Review theo chuẩn
   "control panel công nghiệp", không phải "trang marketing".

Chi tiết breakpoint, token, file và ngưỡng cụ thể nằm ở
[references/checklist.md](references/checklist.md) — **đọc file đó trước khi chấm**.

## Quy trình review (làm theo thứ tự)

### Bước 1 — Xác định phạm vi
Hỏi (hoặc suy ra từ yêu cầu) người dùng muốn review: một màn hình cụ thể (vd Caller), một app
(WebApp/Admin), hay toàn bộ. Nếu không rõ, mặc định review màn/đối tượng vừa được nhắc hoặc vừa sửa
trong hội thoại.

### Bước 2 — Thu thập ngữ cảnh (đọc mã, không đoán)
Với mỗi màn trong phạm vi, đọc:
- Component Razor liên quan (bố cục, class đang dùng, trạng thái render có điều kiện).
- File CSS tương ứng và các `:root` token (xem danh sách file ở checklist).
- Các chuỗi hiển thị trong `Shared/Localization/Strings.cs` cho **cả vi lẫn ja**, để biết nhãn dài
  nhất thực tế là gì (đừng ước lượng).

Không bao giờ nhận xét một con số/hành vi khi chưa đọc đúng dòng CSS/Razor sinh ra nó.

### Bước 3 — Chấm theo 9 tiêu chí
Chấm từng tiêu chí dưới đây theo thang **3 mức**: ✅ Đạt · ⚠️ Cần cải thiện · ❌ Vỡ/Nghiêm trọng.
Mỗi tiêu chí phải kèm *bằng chứng cụ thể* (file:line) — không chấm cảm tính.

1. **Hệ thống thị giác (nhất quán):** màu/spacing/typography lấy từ token (`var(--...)`), không
   hard-code rải rác; WebApp và Admin đọc như một hệ.
2. **Typography & khả đọc từ xa:** phân cấp cỡ chữ rõ, line-height đủ thở, chữ quan trọng đủ to cho
   kiosk; không có chữ 4.5rem cố định ở màn nhỏ gây tràn.
3. **Màu & tương phản (a11y):** text ≥ 4.5:1, chữ lớn/thành phần UI ≥ 3:1 (WCAG AA); trạng thái
   good/warn/bad/responding/stopped phân biệt được, kể cả khi làm mờ (disabled).
4. **Bố cục & khoảng cách:** nhịp spacing đều, căn chỉnh, phân cấp thị giác, mật độ hợp lý cho màn
   cảm ứng (không quá chật).
5. **Responsive (quan trọng nhất ở dự án này):** không tràn/chồng/cắt ở mọi breakpoint mục tiêu
   (375 / 393 / 768 / 852×393 / 1280×800); dùng `clamp()`/`minmax(0,1fr)` thay cho kích thước cứng;
   **không dính bẫy thứ tự CSS** (xem checklist).
6. **Khả năng chạm:** vùng chạm ≥ 44px, khoảng cách nút tránh chạm nhầm, thao tác nguy hiểm có
   nhấn-giữ/xác nhận.
7. **Trạng thái & phản hồi:** hover/active/disabled/loading/empty/error/mất-kết-nối/quá-hạn đều
   được xử lý và nhìn thấy được.
8. **Song ngữ không vỡ:** với nhãn `vi` dài nhất, text ellipsis hoặc wrap gọn, không đẩy phần tử
   khác ra ngoài; header một dòng không bao giờ wrap/tràn.
9. **Chuyển động & âm báo:** animation phục vụ ý nghĩa (nhấp nháy = cần chú ý), tôn trọng
   `prefers-reduced-motion`.

### Bước 4 — Xuất báo cáo (theo đúng mẫu dưới)

## Mẫu báo cáo (BẮT BUỘC dùng đúng cấu trúc này)

```
# Đánh giá thẩm mỹ UI/UX — <phạm vi> (<ngày>)

## Tổng quan
<2–4 câu: ấn tượng chung, điểm mạnh nổi bật, rủi ro lớn nhất.>

## Bảng điểm
| Tiêu chí | Mức | Ghi chú 1 dòng |
|---|---|---|
| 1. Hệ thống thị giác | ✅/⚠️/❌ | ... |
| ... (đủ 9 tiêu chí) | | |

## Findings (xếp theo mức nghiêm trọng, nặng nhất trước)
### 🔴 Nghiêm trọng (vỡ/không dùng được ở màn mục tiêu)
- **[file.css:line]** <mô tả vấn đề> → **Màn ảnh hưởng:** <vd iPhone SE 375 portrait>
  **Đề xuất:** <cách sửa cụ thể, kèm giá trị gợi ý>
### 🟡 Quan trọng (xấu/khó dùng nhưng vẫn chạy)
- ...
### ⚪ Nhỏ (đánh bóng, tùy chọn)
- ...

## Điểm tốt nên giữ
- <những chỗ làm đúng, để không vô tình phá khi sửa>
```

Nguyên tắc khi viết findings:
- Mỗi finding phải **actionable**: nói rõ sửa gì, ở đâu, giá trị gợi ý bao nhiêu — không dừng ở
  "nên cải thiện tương phản".
- Nếu đề xuất đụng tới màn 1280×800, **nói rõ cách giữ nguyên màn chuẩn** (vd dùng clamp với max =
  giá trị hiện tại).
- Không bịa breakpoint hay token không có trong code. Khi không chắc một giá trị render ra sao,
  nói thẳng là cần xác minh (chụp màn hình/chạy app), đừng khẳng định.
- Thành thật: nếu màn vốn đã tốt, báo cáo ngắn và nói rõ "không có vấn đề nghiêm trọng" thay vì
  bịa ra lỗi cho đủ danh sách.

## Giới hạn của chế độ tĩnh (nói cho người dùng biết khi cần)

Review tĩnh bắt được: kích thước cứng gây tràn, bẫy thứ tự CSS, thiếu trạng thái, tương phản token,
nhãn song ngữ quá dài, vùng chạm nhỏ. Nó **không** thay thế mắt người cho: cảm giác "đẹp" tổng thể,
màu render thực tế trên panel kiosk, hay lỗi chỉ lộ khi có dữ liệu thật. Khi một nghi vấn chỉ xác
nhận được bằng hình ảnh, hãy đề nghị người dùng chạy app + chụp màn ở các kích thước mục tiêu rồi
gửi lại — đừng đoán.
