# Checklist chi tiết — aesthetic-review (webdrop)

Đọc file này trước khi chấm. Nội dung:
1. File & token cần đọc, theo từng loại sản phẩm
2. Breakpoint & thiết bị mục tiêu
3. Ngưỡng tương phản (WCAG) & palette màu cho phép
4. Bẫy CSS/HTML đặc thù dự án (đã gặp thật)
5. Checklist theo 9 tiêu chí

---

## 1. File & token cần đọc

### (A) webdrop.store chính — `Sources/system/`
- Chuẩn bắt buộc: `.claude/rules/design-system.md` — đọc trước, đây là nguồn sự thật duy nhất cho
  nhóm này.
- CSS thật: `src/styles/globals.css` (toàn bộ token `:root` + `.wd-container`/`.wd-container-sm` +
  `.reveal`) và `src/styles/help-center.css`. Bootstrap được `@import` từ package npm
  (`bootstrap/dist/css/bootstrap.min.css`) ngay đầu `globals.css` — không phải CDN.
- Font: DM Sans khai báo qua `next/font/google` trong `app/layout.tsx` (biến `--sans`), weights
  300/400/500/600 + italic 400. Không có font nào khác được phép ở nhóm này.
- Component trang bán: `src/components/site/*` (NavBar, Footer, HeroSlider, TemplateGrid,
  PricingSection...). Component admin: `src/components/admin/*` (`AdminLayout.tsx` là layout
  khung sidebar 214px dùng chung).
- CV Builder nằm trong nhóm này nhưng khung hiển thị riêng — xem nhóm (D).

### (B) Template Gói A tĩnh — `Sources/templates/web/[Nhóm ngành]/[slug]/`
- Không có file chuẩn chung — **mỗi site tự định nghĩa token của chính nó**. Đọc
  `assets/css/style.css` của ĐÚNG site đang review (khai báo `:root` ở đầu file, thường có comment
  giải thích Identity Token/font/accent đã chọn).
- Đối chiếu đoạn ghi chú kỹ thuật của chính site đó trong `CLAUDE.md` (gốc project) — gần như mọi
  site đều có 1 đoạn ghi rõ Identity Token, font, Nav pattern, Hero pattern, màu accent, prefix CSS
  đã chọn lúc build. Token hợp lệ là 1 trong 10 preset ở cuối `design-system.md` (hoặc 1 biến thể
  màu của preset đó) — xem danh sách: `organic-earth`, `luxe-dark`, `soft-pastel`, `bold-editorial`,
  `dark-energy`, `clean-corporate`, `zen-minimal`, `retro-bold`, `glass-modern`, `geometric-modern`.
- Cấu trúc file cố định mọi site: `index.html` + các trang `.html` khác cùng cấp, `assets/css/`,
  `assets/js/` (thường có 1 file data riêng kiểu `products-data.js`/`properties-data.js` cho
  site có catalog data-driven), không có build step — mở thẳng bằng trình duyệt.
- Không áp đặt DM Sans / `--accent:#1a6b52` / `.wd-container` của webdrop.store vào nhóm này —
  đó là lỗi chấm, không phải lỗi của site.

### (C) Website Gói B / WebDeploy — `Sources/WebDeploy/[slug]/`
- `website/src/styles/template.css` (frontend công khai) — phải giữ đúng token/font/Identity Token
  của bản tĩnh tương ứng trong `Sources/templates/web/` (nếu site này có bản tĩnh gốc).
- `admin/src/styles/...` + `admin/src/components/AdminLayout.tsx` (layout khung admin riêng của
  WebDeploy — khác file cùng tên ở nhóm A, đọc đúng file trong thư mục site đang xét).
- Component: `website/src/components/*`, `website/src/pages/*`; `admin/src/pages/*`.
- Khi nghi ngờ lệch so với bản tĩnh gốc ở mức pixel — đó là việc của agent `template-align-auditor`,
  không tự đối chiếu thủ công toàn bộ trong skill này (chỉ nêu lệch rõ ràng nếu tình cờ thấy).

### (D) CV Builder template — `Sources/system/src/components/cv/templates/*.tsx`
- File gốc tham chiếu: `CvClassic.tsx` — mọi mẫu khác (`minimal`/`creative`/`dark`/`executive`...)
  phải nhất quán cấu trúc với file này (xem agent `cv-template-builder`).
- Render trong khung xem trước: 1 trang, cuộn dọc (single-page scrollable) — không phân trang/nhiều
  trang như CV truyền thống.

### (E) Tiện ích cá nhân độc lập — `Sources/system/app/[route]/` ngoài mọi route group
- Ví dụ hiện có: `app/facebook/`, `app/docscanner/`, `app/quan-ly-hoa-don/` (tính năng "Quản lý hóa
  đơn", session `hd_session` riêng — xem khối ghi chú "Tính năng 'Quản lý hóa đơn'" trong
  `CLAUDE.md`). Khi người dùng nhắc tới 1 route cùng dạng (vd 1 app quản lý riêng cho 1 lớp học)
  nhưng không thấy tồn tại trên đĩa qua `Glob`/`Grep`, hỏi lại tên/đường dẫn chính xác trước khi
  review thay vì đoán — đây là dạng tính năng được thêm dần, danh sách trên có thể chưa đầy đủ.
- CSS nền tảng: vẫn là `src/styles/globals.css` của nhóm (A) (kế thừa qua `app/layout.tsx` gốc —
  mọi route trong `app/` đều nằm dưới layout này trừ khi tự khai báo `layout.tsx` riêng) — tức vẫn
  có DM Sans + Bootstrap + toàn bộ token `:root` dùng được, KHÔNG cần đọc thêm file CSS riêng nào
  trừ khi route đó tự import CSS module/file riêng (kiểm bằng Grep `import.*\.css` trong file route).
  Khác nhóm (A) ở chỗ: không dùng `<NavBar>`/`<Footer>` (`src/components/site/*`), và thường dựng
  UI trực tiếp bằng class tiện ích Bootstrap (`card`, `btn`, `badge`, `form-control`, `d-flex`) thay
  vì pattern section-header (eyebrow/sec-title/sec-sub) hay `.wd-container` của trang bán hàng.
- Chấm vẫn đủ 9 tiêu chí, nhưng nới lỏng tiêu chí 1 (không bắt buộc có prefix class riêng hay theo
  đúng component pattern trang bán hàng) — đây là tiện ích nội bộ, không phải trang bán/marketing.

### Token màu/phông thường gặp (tham chiếu, không hard-code lại)
Nhóm (A): `--bg, --surface, --dark, --dark2, --sidebar, --border, --border-light, --text, --text-2,
--text-3, --accent, --accent-h, --accent-light, --accent-mid, --warm, --warm2, --danger, --sans`.
Nhóm (B)/(C): tên biến tùy site (thường theo 17 biến gốc `shop-ban-hang` nếu site có hệ theme —
`--bg, --surface, --dark, --dark2, --border, --border-light, --text, --text-2, --text-3, --accent,
--accent-h, --accent-light, --accent-mid, --sage, --sage-h, --sage-light, --cream-deep,
--terracotta-bg`). Nếu thấy mã màu hex rải rác thay vì `var(--...)`, cân nhắc đó là nợ nhất quán
(tiêu chí 1) — trừ khi là 1 trong các màu inline được phép (xem mục 3) hoặc màu dùng đúng một lần
có chủ đích (ghi rõ trong comment CSS).

---

## 2. Breakpoint & thiết bị mục tiêu

**Không có 1 "màn chuẩn" cố định** như app kiosk — mục tiêu là responsive liền mạch 320px → 4K,
mobile-first (xem `rules/coding-workflow.md`).

Breakpoint chuẩn dự án, luôn test đủ cả 5:
| Breakpoint | Ý nghĩa | Rủi ro điển hình |
|---|---|---|
| 320px | điện thoại nhỏ nhất | nav/hero/toolbar tràn, nút chữ quá to |
| 576px | điện thoại lớn | grid 2 cột bắt đầu, card bóp méo |
| 768px | tablet dọc / breakpoint hamburger | menu chuyển hamburger, sidebar admin cần sập |
| 1024px | tablet ngang / laptop nhỏ | grid 3-4 cột, sidebar admin cố định bắt đầu hiện |
| 1200px+ | desktop | `.wd-container`/container riêng đạt max-width, không giãn vô hạn |

2 loại layout cần soi riêng:
- **Trang công khai** (site bán hàng hoặc site khách hàng): nav responsive (transparent→scrolled
  hoặc floating), carousel hero, grid sản phẩm/bài viết, footer đa cột.
- **Trang admin** (webdrop admin hoặc admin của WebDeploy): `body{display:flex;height:100vh;
  overflow:hidden}`, sidebar 214px dark cố định trên desktop — PHẢI chuyển sang hamburger/offcanvas
  hợp lý dưới 768-992px (tùy site), không được chỉ ẩn sidebar mà không có cách mở lại.

---

## 3. Ngưỡng tương phản (WCAG 2.1 AA) & palette cho phép

- Chữ thường: tỉ lệ tương phản nền/chữ **≥ 4.5:1**.
- Chữ lớn (≥ 24px, hoặc ≥ 18.66px nếu in đậm): **≥ 3:1**.
- Thành phần UI & biểu tượng mang nghĩa (viền nút, icon trạng thái, badge): **≥ 3:1**.
- Khi làm mờ `disabled`/hết hàng (vd `opacity:.5`), kiểm tra chữ còn đọc được không — đặc biệt với
  badge trạng thái (hết hàng, hết hạn, chờ xử lý) vẫn phải đọc rõ khi bị làm mờ.

**5 màu inline được phép ở nhóm (A) webdrop.store** (ngoài CSS var, theo `design-system.md`):
`#4ade80` (bright green trên nền tối), `#f59e0b` (sao đánh giá), `#dc2626` (lỗi khẩn cấp),
`#d97706` (cảnh báo), `#0068FF` (nút Zalo). Ở nhóm (B)/(C), mỗi site có thể có ngoại lệ riêng của
nó (ghi trong CSS/CLAUDE.md) — không áp 5 màu này làm chuẩn cho site khách hàng.

Chế độ tĩnh chỉ ước lượng được tương phản từ giá trị token; nếu nghi ngờ sát ngưỡng, nói rõ cần đo
bằng công cụ trên màu render thật.

---

## 4. Bẫy CSS/HTML đặc thù dự án (đã gặp thật — kiểm kỹ)

Đây là các lỗi từng xảy ra thật trong chính dự án này (ghi lại trong `CLAUDE.md`). Mỗi lần review
nên quét đúng những mẫu này trước, vì chúng tái diễn nhiều lần ở các site khác nhau.

### 4.1 `[hidden]` bị Bootstrap đè mất (CSS specificity trap)
Thuộc tính `[hidden]` chỉ có hiệu lực ở UA stylesheet (`display:none` mặc định của trình duyệt) —
nếu phần tử đó còn mang 1 class Bootstrap có khai báo `display` riêng (vd `.row` → `display:flex`),
rule tác giả (`.row{display:flex}`) THẮNG `[hidden]` bất kể thứ tự, vì author stylesheet luôn thắng
UA stylesheet. Hậu quả thật đã gặp: 1 khối giỏ hàng dùng `.row` + `hidden` vẫn hiện ra cho mọi khách
lần đầu ghé (localStorage rỗng). **Cách phát hiện:** tìm mọi phần tử vừa có `hidden`/hoặc toggle
`[hidden]` bằng JS vừa mang class Bootstrap có `display` riêng (`.row`, `.d-flex`, `.d-grid`...).
**Cách sửa:** luôn thêm rule tường minh `.xxx[hidden]{display:none}` cho đúng selector đó.

### 4.2 Card trong lưới không canh đáy (giá/CTA co theo độ dài tên/mô tả)
Thẻ sản phẩm/bài viết/dự án trong 1 lưới mà không dùng flexbox cột → khối giá/CTA nằm ngay dưới nội
dung, độ cao thẻ đổi theo độ dài tên/mô tả → giá các thẻ cùng hàng không canh thẳng. **Cách sửa
chuẩn** (đã áp dụng hàng loạt cho 22 site shop): thẻ `display:flex;flex-direction:column;
height:100%`; ảnh `flex-shrink:0`; vùng nội dung `flex:1 1 auto;display:flex;flex-direction:column`;
khối giá/footer `margin-top:auto`.

### 4.3 Carousel hero nhiều slide → nhiều `<h1>` cùng lúc
Mỗi slide hero tự đặt `<h1>` riêng cho tiêu đề của mình → 4 slide = 4 `<h1>` cùng tồn tại trong DOM
(vi phạm "1 `<h1>`/trang", hại SEO/accessibility). **Quy tắc:** chỉ slide đầu tiên/active mặc định
dùng `<h1>`, các slide còn lại dùng `<h2>` (giữ nguyên class CSS, chỉ đổi thẻ).

### 4.4 Grid track không co được dưới nội dung
`grid-template-columns: repeat(n, 1fr)` ngầm là `minmax(auto,1fr)`; cận dưới `auto` = min-content
của item (gồm cả `min-height` nếu có), nên track **không co dưới nội dung** → tràn trên màn hẹp.
**Sửa:** `minmax(0,1fr)` cho track + `min-height:0` trên item để cho phép co.

### 4.5 Toolbar lọc/offcanvas đè lên nav floating trên mobile
Khi site vừa có nav floating/fixed vừa có toolbar lọc sticky (phổ biến ở template shop/BĐS), 2 lớp
`position:fixed/sticky` dễ chồng lên nhau hoặc hamburger bị ẩn dưới z-index sai ở các breakpoint
hẹp (đã gặp thật, phải fix bằng Playwright mới phát hiện được responsive thật). **Kiểm:** đo
`z-index`/`top` của cả 2 lớp ở 320-768px, không chỉ nhìn ở desktop.

### 4.6 Label/input thiếu cặp `htmlFor`/`id`
Lỗi tái diễn ở nhiều site/nhiều form khác nhau (form liên hệ, form admin CRUD, form đặt lịch) —
`<label>` không có `htmlFor` trỏ đúng `id` của input tương ứng → click vào label không focus được
input, vi phạm a11y. **Kiểm bằng Grep:** mọi `<label>` trong file đang review phải có `htmlFor`/
`for` khớp 1 `id` thật tồn tại trong cùng form.

### 4.7 Reveal animation không nên lặp observer trong từng component (riêng React — nhóm C)
Ở bản React (WebDeploy), `IntersectionObserver` cho `.reveal` phải đặt **1 lần duy nhất ở `AppShell`
toàn cục**, dependency `[location.pathname, settings]` — không tạo observer riêng lẻ trong từng
trang/component (tốn tài nguyên, dễ miss phần tử render sau khi observer đã chạy).

---

## 5. Checklist theo 9 tiêu chí

### 1. Hệ thống thị giác (nhất quán)
- [ ] Màu/spacing/font lấy từ token đúng của SẢN PHẨM đang xét (không hex/px ma thuật rải rác).
- [ ] Prefix class riêng, nhất quán xuyên suốt site đó.
- [ ] Container riêng dùng xuyên suốt — không trộn với `.container` Bootstrap mặc định.
- [ ] Bo góc, độ dày viền, bóng đổ nhất quán giữa các khối cùng vai trò.

### 2. Typography & cấu trúc heading
- [ ] Có phân cấp rõ (h1 > h2 > h3), không nhảy cấp (h1 → h3).
- [ ] **Đúng 1 `<h1>`/trang** — kiểm riêng carousel hero nhiều slide (mục 4.3).
- [ ] `line-height` đủ cho câu tiếng Việt dài, nhãn/tiêu đề không bị bóp 1 dòng gây tràn.
- [ ] Số liệu (giá, thống kê) dùng font/định dạng không nhảy cột khi đổi giá trị.

### 3. Màu & tương phản
- [ ] Đạt ngưỡng WCAG mục 3.
- [ ] Trạng thái (badge đơn hàng/tồn kho/nổi bật...) phân biệt được bằng cả màu lẫn chữ/icon, không
      chỉ dựa màu (người mù màu).
- [ ] Trạng thái `disabled`/hết hàng/hết hạn vẫn giữ thông tin cốt lõi đọc được.

### 4. Bố cục & khoảng cách
- [ ] Nhịp spacing đều (không chỗ chật chỗ rộng vô cớ).
- [ ] Căn chỉnh theo lưới; các hàng/card cùng loại thẳng cột.
- [ ] **Card cùng 1 lưới canh đáy đều nhau** bất kể độ dài nội dung (mục 4.2).
- [ ] Mật độ hợp lý, không nhồi quá nhiều vào một màn hình nhỏ.

### 5. Responsive
- [ ] Không tràn/chồng/cắt ở 320/576/768/1024/1200px+ (mục 2).
- [ ] Không dính các bẫy mục 4 (đặc biệt 4.1, 4.4, 4.5).
- [ ] Dùng `clamp()`/`minmax(0,1fr)` thay kích thước cứng ở chỗ cần co.
- [ ] Sidebar admin chuyển hamburger/offcanvas đúng breakpoint, có cách mở lại trên mobile.

### 6. Khả năng thao tác & an toàn
- [ ] Vùng chạm ≥ 44×44px cho nút chính trên mobile.
- [ ] Khoảng cách giữa các nút đủ tránh chạm nhầm.
- [ ] Thao tác phá hủy/khó hoàn tác (xoá, hủy đơn, hạ cấp tài khoản, hủy hóa đơn, xoá mặt hàng đã
      có dữ liệu) có `window.confirm`/modal xác nhận.

### 7. Trạng thái & phản hồi
- [ ] Có xử lý hình ảnh cho: hover (desktop), active (nhấn), disabled, loading/spinner, danh sách
      rỗng, lỗi (toast/popup), mất kết nối (nếu có).
- [ ] Ngành shop: filter/sort/phân trang áp dụng **tức thì**, không có nút "Áp dụng" riêng.
- [ ] Mỗi trạng thái nhìn thấy rõ ràng, không mơ hồ.

### 8. Nội dung động không vỡ layout
- [ ] Tên/tiêu đề dài nhất hợp lý không tràn/đẩy vỡ card, nav, bảng.
- [ ] Mô tả nhiều dòng không đẩy phần tử khác (đặc biệt giá/CTA — xem mục 4.2) ra khỏi vị trí.
- [ ] Ảnh thiếu/tỉ lệ sai không làm vỡ bố cục (có `object-fit`/khung cố định hợp lý).
- [ ] Danh sách rỗng (0 sản phẩm/0 bài viết sau khi lọc) có trạng thái empty-state rõ ràng, không
      để trống trơn khó hiểu.

### 9. Chuyển động & hiệu ứng
- [ ] Animation có ý nghĩa (nhấn mạnh thông tin quan trọng), không trang trí thừa/gây rối mắt.
- [ ] Có nhánh `@media (prefers-reduced-motion: reduce)` tắt animation không cần thiết.
- [ ] `.reveal` + `IntersectionObserver` trigger đúng, threshold hợp lý; ở React đặt đúng vị trí
      (mục 4.7).
