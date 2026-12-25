# Checklist chi tiết — aesthetic-review (ForkLiftCall)

Đọc file này trước khi chấm. Nội dung:
1. File & token cần đọc
2. Breakpoint & thiết bị mục tiêu
3. Ngưỡng tương phản (WCAG)
4. Bẫy CSS đặc thù dự án (đã gặp thật)
5. Checklist theo 9 tiêu chí

---

## 1. File & token cần đọc

### WebApp (kiosk Caller/Receiver — Blazor WebAssembly)
- CSS chính: `src/IMIP.TochuForkLift.WebApp/wwwroot/css/app.css` — toàn bộ token nằm trong `:root`
  (palette sáng). Nhiều chỗ còn comment giải thích chủ đích; đọc comment để không "sửa" nhầm thứ cố ý.
- Component bố cục: `Pages/Caller.razor`, `Pages/Receiver.razor`, `Pages/Login.razor`;
  `Components/Caller/*` (`CallButtons`, `CancelButton`, `StatusHeader`, `CaseSelector`),
  `Components/Receiver/*` (`CallList`, `CallCard`, `UnitStatusBar`, `LiftToggle`,
  `ConnectionStatusBanner`, `CallHistoryModal`).

### Admin (cổng quản trị — Blazor Server)
- CSS chính: `src/IMIP.TochuForkLift.Admin/wwwroot/app.css` — dùng **rem**, nên có chức năng chỉnh
  cỡ chữ toàn cục (`html { font-size }` qua `wwwroot/js/theme.js` → `window.adminFontScale`,
  `localStorage`). Khi review Admin phải nhớ: đổi font-scale làm scale mọi thứ dùng rem → nếu có
  chỗ dùng `px` cứng, nó **không** scale theo và sẽ lệch khi người dùng kéo cỡ chữ.
- Component: `Components/Pages/*` (Dashboard, Terminals, History, Patlite, Settings, Profile,
  Login), `Components/Dashboard/BarChart.razor`.

### Dùng chung
- Chuỗi hiển thị: `src/IMIP.TochuForkLift.Shared/Localization/Strings.cs` — mỗi key có bản `vi` và
  `ja`. Nhãn loại cuộc gọi + thùng dựng ở `Localization/CallLabels.cs`.
- Mặc định ngôn ngữ: **WebApp = ja**, **Admin = vi**. Nhưng cả hai đổi được → luôn chấm với **bản
  dài hơn** (gần như luôn là `vi`) làm trường hợp xấu nhất.

### Token màu/phông thường gặp (tham chiếu, không hard-code lại)
`--accent`, `--good`, `--warn`, `--bad`, `--responding`, `--calling-border`, `--lift-stopped`,
`--offline`, `--ink`, `--muted`, `--line`, `--surface`, `--surface-2`, `--screen`,
`--font-display`, `--font-body`, `--font-mono`. Nếu thấy mã màu hex rải rác thay vì `var(--...)`,
cân nhắc đó là nợ nhất quán (tiêu chí 1) — trừ khi là màu dùng đúng một lần có chủ đích.

---

## 2. Breakpoint & thiết bị mục tiêu

**Màn chuẩn khách (ground truth, không được xấu đi):** 1280×800 landscape.

Thiết bị phải kiểm (suy luận từ CSS):
| Thiết bị | Kích thước | Hướng | Rủi ro điển hình |
|---|---|---|---|
| Kiosk chuẩn | 1280×800 | ngang | (mốc so sánh — phải giữ nguyên) |
| iPhone SE | 375×667 | dọc | header pill tràn, nút/chữ quá to |
| iPhone 16 | 393×852 | dọc | nút gọi xếp dọc tràn, icon lệch |
| iPhone 16 | 852×393 | ngang | chiều cao thấp → mọi thứ chồng nhau |
| iPad Mini | 768×1024 | dọc | lệch nhẹ, mật độ |

Breakpoint đang dùng trong `app.css` (WebApp): `orientation:portrait|landscape`, và
`max-width` 999 / 900 / 860 / 700 / 520 / 400. Khi đề xuất breakpoint mới, ưu tiên **tái dùng mốc
sẵn có** thay vì thêm mốc mới chồng chéo.

---

## 3. Ngưỡng tương phản (WCAG 2.1 AA)

- Chữ thường: tỉ lệ tương phản nền/chữ **≥ 4.5:1**.
- Chữ lớn (≥ 24px, hoặc ≥ 18.66px nếu in đậm): **≥ 3:1**.
- Thành phần UI & biểu tượng mang nghĩa (viền nút, icon trạng thái): **≥ 3:1**.
- Khi làm mờ `disabled` (vd `opacity:.4`), kiểm tra chữ còn đọc được không — đặc biệt với chip
  trạng thái "đang được chọn" vẫn phải đọc rõ khi bị khóa (người vận hành cần biết trạng thái hiện
  tại). Đây là lỗi hay gặp: làm mờ cả chip đã chọn khiến mất thông tin.

Chế độ tĩnh chỉ ước lượng được tương phản từ giá trị token; nếu nghi ngờ sát ngưỡng, nói rõ cần đo
bằng công cụ trên màu render thật.

---

## 4. Bẫy CSS đặc thù dự án (đã gặp thật — kiểm kỹ)

Đây là các lỗi từng xảy ra trong chính repo này. Mỗi lần review nên quét đúng những mẫu này.

### 4.1 Bẫy thứ tự nguồn (source-order) — nguy hiểm & khó thấy nhất
Một rule override đặt **trong `@media`** nhưng nằm **trước** rule gốc cùng selector (cùng
specificity) sẽ **vô hiệu** — vì khi hai rule cùng độ ưu tiên, rule đứng **sau** trong file thắng,
bất kể media query. Đã xảy ra với `.lift-pill` (khối `@media (max-width:400px)` ở ~dòng 222 bị rule
gốc `.lift-pill` ở ~dòng 395 ghi đè → pill không bao giờ thu nhỏ trên mobile).
**Cách phát hiện:** với mỗi selector xuất hiện cả trong `@media` lẫn ở rule gốc, kiểm số dòng — nếu
rule gốc đứng sau media, override đã chết.
**Cách sửa ưu tiên:** đưa logic co giãn vào `clamp()` ngay tại **rule gốc** (độc lập thứ tự), thay
vì dựa vào media query.

### 4.2 Kích thước cứng trong khối `overflow:hidden` → tràn & chồng
`.kiosk-page` có `overflow:hidden`. Nút dùng `font-size`/`min-height`/icon cố định (vd 4.5rem /
130px / 60px) sẽ khiến nội dung vượt 100dvh và **tràn ra ngoài hộp**, icon/chữ đè lên phần tử khác
(không scroll mà bị cắt). **Sửa:** `clamp(min, vmin, max)` cho cỡ chữ/icon/padding;
`overflow:hidden` trên chính nút để chặn tràn nội bộ.

### 4.3 Grid track không co được
`grid-template-columns: repeat(n, 1fr)` ngầm là `minmax(auto,1fr)`; cận dưới `auto` = min-content
của item (gồm cả `min-height`), nên track **không co dưới nội dung** → tràn trên màn hẹp. **Sửa:**
`minmax(0,1fr)` + đặt `min-height:0` trên item để cho phép co.

### 4.4 Quy ước `clamp()` giữ nguyên màn chuẩn
Luôn đặt **`max` = giá trị hiện tại ở 1280×800**, và chọn hệ số `vmin` sao cho tại `vmin` của màn
chuẩn (= 800) nó **đạt đúng `max`** (vd 1.5rem=24px → `3vmin` vì 3%×800=24px → `clamp(0.78rem, 3vmin,
1.5rem)`). Nhờ vậy màn 1280×800 không đổi, màn nhỏ tự co. Dùng `vmin` (không phải `vw`) để xử lý
được cả landscape chiều cao thấp (852×393).

### 4.5 Header một dòng
`.kiosk-header` cố ý `flex-wrap:nowrap` ở mọi kích thước. Nội dung phải **tự lược bớt** (ẩn
subtitle/brand-name, gộp action vào menu 3 chấm) chứ không được để hàng wrap/tràn. Khi review
header, kiểm: với nhãn `vi` dài nhất, tổng bề rộng icon + pill + clock + menu còn ≤ bề rộng màn nhỏ
nhất (375) không.

---

## 5. Checklist theo 9 tiêu chí

### 1. Hệ thống thị giác (nhất quán)
- [ ] Màu/spacing/phông lấy từ `var(--...)`, không hex/px ma thuật rải rác.
- [ ] WebApp và Admin chia sẻ cùng ngôn ngữ thị giác (palette sáng, bo góc, phông).
- [ ] Bo góc, độ dày viền, bóng đổ nhất quán giữa các khối cùng vai trò.

### 2. Typography & khả đọc từ xa
- [ ] Có phân cấp rõ (tiêu đề > nhãn > phụ), không "một cỡ chữ cho tất cả".
- [ ] Chữ chức năng chính đủ to cho người đứng xa; nhưng không cố định quá lớn gây tràn ở màn nhỏ.
- [ ] `line-height` đủ cho chữ nhiều dòng (nhãn vi dài hay wrap 2 dòng).
- [ ] Số liệu/đồng hồ dùng `font-mono` + `tabular-nums` để không nhảy cột.

### 3. Màu & tương phản
- [ ] Đạt ngưỡng WCAG mục 3.
- [ ] Trạng thái good/warn/bad/responding/stopped phân biệt được bằng **cả màu lẫn hình/chữ** (không
      chỉ dựa màu — người mù màu).
- [ ] Trạng thái `disabled`/khóa vẫn giữ thông tin cốt lõi đọc được.

### 4. Bố cục & khoảng cách
- [ ] Nhịp spacing đều (không chỗ chật chỗ rộng vô cớ).
- [ ] Căn chỉnh theo lưới; các hàng cùng loại thẳng cột.
- [ ] Mật độ hợp kiosk cảm ứng: không nhồi quá nhiều vào một màn.

### 5. Responsive
- [ ] Không tràn/chồng/cắt ở mọi thiết bị mục tiêu (mục 2).
- [ ] Không dính bẫy mục 4 (đặc biệt 4.1 source-order).
- [ ] Dùng `clamp()`/`minmax(0,1fr)` thay kích thước cứng ở chỗ cần co.
- [ ] Màn 1280×800 **không đổi** sau mọi đề xuất.

### 6. Khả năng chạm
- [ ] Vùng chạm ≥ 44×44px ở mọi kích thước (kiểm cả sau khi co bằng clamp — `min` của clamp phải
      còn đủ lớn).
- [ ] Khoảng cách giữa các nút đủ tránh chạm nhầm.
- [ ] Thao tác khó hoàn tác (hủy cuộc gọi, đổi trạng thái thang, hủy nhận) có nhấn-giữ hoặc hộp
      thoại xác nhận.

### 7. Trạng thái & phản hồi
- [ ] Có xử lý hình ảnh cho: hover (desktop Admin), active (nhấn), disabled, loading/spinner, danh
      sách rỗng, lỗi (popup), mất kết nối (banner + làm mờ nút), quá hạn (overdue), đang nhấn-giữ.
- [ ] Mỗi trạng thái nhìn thấy rõ ràng, không mơ hồ.

### 8. Song ngữ không vỡ
- [ ] Với nhãn `vi` dài nhất (tra `Strings.cs`): text ellipsis gọn hoặc wrap, không đẩy phần tử
      khác ra ngoài / không tràn.
- [ ] Nút có nhãn dài không bị cắt chữ giữa chừng một cách khó hiểu.
- [ ] Header vẫn một dòng với nhãn vi (mục 4.5).

### 9. Chuyển động & âm báo
- [ ] Animation có ý nghĩa (nhấp nháy = cần chú ý: cuộc gọi đang chờ, sự cố), không trang trí thừa.
- [ ] Có nhánh `@media (prefers-reduced-motion: reduce)` tắt animation.
- [ ] (WebApp) phản hồi hình ảnh cho nhấn-giữ (thanh fill theo `--hold-ms`) hiển thị đúng tiến trình.
