---
name: aesthetic-review
description: >-
  Đánh giá thẩm mỹ (UI) và trải nghiệm (UX) của giao diện trong dự án webdrop — webdrop.store chính
  (Sources/system), template Gói A tĩnh (Sources/templates/web), website Gói B WebDeploy
  (Sources/WebDeploy), và CV Builder — bằng cách đọc tĩnh mã HTML/CSS/TSX (không cần chạy app),
  chấm theo rubric 9 tiêu chí và xuất báo cáo tiếng Việt có bảng điểm + findings ưu tiên kèm
  file:line và đề xuất sửa. BẮT BUỘC dùng skill này khi người dùng nói tới: "review UI", "đánh giá
  thẩm mỹ / giao diện", "UI/UX", "giao diện có đẹp/ổn không", "layout có vỡ không", "trang trông
  kỳ/cùi/xấu", "kiểm tra responsive / mobile", "so với thiết kế/template gốc" — kể cả khi họ không
  nói chữ "skill", và đặc biệt ngay sau khi vừa sửa CSS/HTML/TSX và muốn biết chất lượng hình ảnh.
  Không dùng cho review bug logic/nghiệp vụ/bảo mật (đó là agent `reviewer` hoặc lệnh /code-review)
  và không dùng để đối chiếu pixel-perfect 1:1 giữa bản tĩnh và bản WebDeploy (đó là agent
  `template-align-auditor`). Cũng khác agent `qa-tester` (checklist PASS/FAIL tuân thủ cứng design
  system) — skill này chấm điểm UX/thẩm mỹ có phân nhánh đúng theo loại sản phẩm đang xét.
---

# Aesthetic Review — Đánh giá thẩm mỹ UI/UX cho webdrop

Skill này giúp đánh giá **chất lượng hình ảnh và trải nghiệm** của giao diện, dựa trên việc đọc mã
nguồn (HTML/CSS tĩnh, hoặc TSX + CSS của React), không chạy app. Mục tiêu không phải "bắt bug logic/
nghiệp vụ/bảo mật" (đã có agent `reviewer` / `/code-review`), không phải "đối chiếu pixel-perfect
bản tĩnh ↔ bản WebDeploy React" (đã có agent `template-align-auditor`), và không phải "chạy checklist
PASS/FAIL cứng theo 1 bộ design system cố định" (đã có agent `qa-tester`) — mà trả lời câu hỏi:
*giao diện có đẹp, nhất quán, dễ dùng, không vỡ trên mọi kích thước màn hình, và đúng với bản sắc
thiết kế của CHÍNH sản phẩm đang xét không?*

Luôn viết báo cáo bằng **tiếng Việt**.

## Vì sao dự án này cần review riêng (bối cảnh bắt buộc đọc trước khi chấm)

webdrop không phải 1 website duy nhất — đây là 1 dự án **bán nhiều sản phẩm khác nhau**, mỗi sản
phẩm có "chuẩn đẹp" riêng của chính nó. Ba điểm dưới đây chi phối mọi nhận định — bỏ qua là chấm sai:

1. **Không có 1 design system chung cho mọi thứ.** `webdrop.store` chính (`Sources/system`) PHẢI
   tuân nghiêm `.claude/rules/design-system.md` (Bootstrap 5.3.3, font DM Sans duy nhất, palette
   CSS var cố định, `.wd-container`). Nhưng mỗi **template sản phẩm** (Gói A tĩnh hoặc Gói B
   WebDeploy bán cho khách) có **Identity Token + font + Nav + Hero + màu accent + prefix class
   RIÊNG của chính nó** (1 trong 10 token ở cuối `design-system.md`, hoặc 1 biến thể màu) — đây là
   chủ đích thiết kế, không phải lỗi. Việc đầu tiên luôn là xác định **đang chấm sản phẩm nào**
   (xem Bước 1) rồi đọc đúng CSS gốc của chính nó, tuyệt đối không áp đặt palette DM Sans/
   `--accent:#1a6b52` của webdrop.store vào 1 site khách hàng khác identity.
2. **Nội dung phần lớn do admin/khách tự nhập tự do qua CMS** (tên sản phẩm, bài viết, mô tả, tin
   đăng BĐS...) — không phải copy cố định như 1 app nội bộ. Luôn chấm responsive/layout với giả định
   **nội dung dài nhất hợp lý** (tên sản phẩm dài, mô tả nhiều dòng, nhiều mặt hàng) làm trường hợp
   xấu nhất — đừng chỉ nhìn dữ liệu seed/demo vốn thường được viết gọn đẹp.
3. **Responsive mobile-first, không có 1 màn "chuẩn" cố định.** Mục tiêu luôn là 320px → 4K (breakpoint
   chuẩn dự án: 320 / 576 / 768 / 1024 / 1200px+ — xem `rules/coding-workflow.md`). Nhưng 2 loại
   layout cần soi khác nhau: **trang công khai** (nav responsive, grid sản phẩm, carousel hero) và
   **trang admin** (sidebar cố định 214px trên desktop, phải sập xuống hamburger/offcanvas hợp lý
   trên mobile — xem `body{display:flex;height:100vh;overflow:hidden}` pattern ở `design-system.md`).

Chi tiết file cần đọc theo từng loại sản phẩm, breakpoint, ngưỡng tương phản và các bẫy CSS đã từng
xảy ra thật trong chính dự án này nằm ở [references/checklist.md](references/checklist.md) — **đọc
file đó trước khi chấm**.

## Quy trình review (làm theo thứ tự)

### Bước 1 — Xác định phạm vi VÀ loại sản phẩm (quan trọng nhất, quyết định mọi bước sau)

Trước tiên xác định đang review file/trang nào, rồi xếp vào đúng 1 trong 5 nhóm (chi tiết file cần
đọc mỗi nhóm xem checklist mục 1):

- **(A) webdrop.store chính** — `Sources/system/` (trang bán hàng, checkout, admin quản trị, CV
  Manager). Chuẩn: `.claude/rules/design-system.md` áp dụng nghiêm ngặt.
- **(B) Template Gói A tĩnh** — `Sources/templates/web/[Nhóm ngành]/[slug]/` (HTML/CSS/Bootstrap
  thuần, không build). Chuẩn: Identity Token + font + prefix **riêng của chính site đó** — đọc
  `assets/css/style.css` của site để biết token thật, đối chiếu ghi chú kỹ thuật của site đó trong
  `CLAUDE.md` (mỗi site có 1 đoạn ghi rõ token/màu/font/nav/hero đã chọn).
- **(C) Website Gói B / WebDeploy** — `Sources/WebDeploy/[slug]/website/` + `/admin/` (React SPA).
  CSS ở `website/src/styles/template.css` (+ `admin/src/styles/...`), phải giữ đúng Identity Token
  của bản tĩnh gốc tương ứng trong `Sources/templates/web/`. Chỉ chấm **chất lượng thẩm mỹ** — nếu
  cần đối chiếu từng pixel với bản tĩnh gốc, đó là việc của agent `template-align-auditor`, không
  phải skill này.
- **(D) CV Builder template** — `Sources/system/src/components/cv/templates/*.tsx`. Chuẩn: nhất
  quán với `CvClassic.tsx` (file gốc tham chiếu) và khung xem trước 1 trang cuộn dọc.
- **(E) Tiện ích cá nhân độc lập** — các route sống trong `Sources/system/app/` NGOÀI mọi route
  group, không nghiệp vụ webdrop.store (vd `app/facebook/`, `app/docscanner/`,
  `app/quan-ly-hoa-don/` — "Quản lý hóa đơn"; và tương lai sẽ có các route tương tự khác, ví dụ 1
  app quản lý riêng cho 1 lớp học). Các route này **vẫn kế thừa `globals.css`** (Bootstrap + token
  CSS var + font DM Sans) qua `app/layout.tsx` gốc, chỉ khác là KHÔNG dùng `<NavBar>`/`<Footer>` và
  thường dựng UI bằng class tiện ích Bootstrap thuần (`card`, `btn`, `badge`, `form-control`) thay
  vì theo đúng pattern section-header/eyebrow của trang bán hàng. Chấm vẫn theo đủ 9 tiêu chí, chỉ
  nới lỏng tiêu chí 1 (không bắt phải có prefix class riêng/section-header kiểu trang bán hàng),
  nhưng vẫn áp dụng đúng palette/token của `globals.css` (vì đang dùng chung CSS đó).

Nếu người dùng không nói rõ, mặc định review đối tượng vừa được nhắc hoặc vừa sửa trong hội thoại.
Nếu người dùng nêu tên 1 route/tính năng mà bạn không thấy tồn tại trên đĩa (`Glob`/`Grep` không ra
kết quả), hỏi lại để xác nhận đường dẫn/tên chính xác trước khi review, thay vì đoán.

### Bước 2 — Thu thập ngữ cảnh (đọc mã, không đoán)

Với mỗi trang trong phạm vi, đọc:
- HTML/TSX liên quan (bố cục, class đang dùng, trạng thái render có điều kiện, dữ liệu động từ API
  nào đổ vào).
- File CSS tương ứng và các token trong `:root` (xem danh sách file theo nhóm A/B/C/D ở checklist).
- Nếu là nhóm (B)/(C): đọc đoạn ghi chú kỹ thuật của CHÍNH site đó trong `CLAUDE.md` để biết
  Identity Token/accent/prefix/font đã chọn chủ đích — tránh chấm nhầm "màu lạ" trong khi đó là
  thiết kế có chủ đích.
- Nội dung mẫu dài nhất thực tế có trong seed/dữ liệu demo (tên sản phẩm, tiêu đề bài viết...), để
  biết trường hợp xấu nhất là gì thay vì ước lượng.

Không bao giờ nhận xét một con số/hành vi khi chưa đọc đúng dòng CSS/HTML/TSX sinh ra nó.

### Bước 3 — Chấm theo 9 tiêu chí

Chấm từng tiêu chí dưới đây theo thang **3 mức**: ✅ Đạt · ⚠️ Cần cải thiện · ❌ Vỡ/Nghiêm trọng.
Mỗi tiêu chí phải kèm *bằng chứng cụ thể* (file:line) — không chấm cảm tính.

1. **Hệ thống thị giác (nhất quán):** màu/spacing/font lấy từ CSS var/token đúng của SẢN PHẨM đang
   xét (không hard-code màu ngoài palette cho phép — xem checklist mục 3); prefix class riêng nhất
   quán cho site đó (`wd-`, `rn-`, `dh-`, v.v.); container riêng dùng xuyên suốt, không trộn lẫn
   với `.container` Bootstrap mặc định.
2. **Typography & cấu trúc heading:** phân cấp rõ (h1 > h2 > h3, không nhảy cấp); **đúng 1 `<h1>`
   trên mỗi trang** kể cả khi có carousel hero nhiều slide (chỉ slide đầu/active dùng `<h1>`, các
   slide khác dùng `<h2>` — xem checklist mục 4.3); `line-height` đủ thở cho câu tiếng Việt dài.
3. **Màu & tương phản (a11y):** text thường ≥ 4.5:1, chữ lớn/thành phần UI ≥ 3:1 (WCAG AA); trạng
   thái (badge đơn hàng, tồn kho, nổi bật/hết hàng, hoàn thành/chờ xử lý...) phân biệt được không
   chỉ dựa vào màu.
4. **Bố cục & khoảng cách:** nhịp spacing đều, căn chỉnh theo lưới; **card trong cùng 1 lưới phải
   canh đáy đều nhau bất kể tên/mô tả dài ngắn khác nhau** (bug pattern đã gặp lặp lại ở nhiều
   template shop — xem checklist mục 4.2).
5. **Responsive:** không tràn/chồng/cắt ở mọi breakpoint mục tiêu (320 / 576 / 768 / 1024 / 1200+);
   dùng `clamp()`/`minmax(0,1fr)` thay kích thước cứng ở chỗ cần co; không dính các bẫy CSS đã từng
   xảy ra thật (xem checklist mục 4).
6. **Khả năng thao tác & an toàn:** vùng chạm đủ lớn cho nút chính trên mobile (tối thiểu ~44px);
   thao tác phá hủy/không hoàn tác được (xoá, hủy đơn, hạ cấp tài khoản, hủy hóa đơn...) có
   `window.confirm`/modal xác nhận trước khi thực thi.
7. **Trạng thái & phản hồi:** hover/active/disabled/loading/rỗng/lỗi/mất kết nối đều được xử lý và
   nhìn thấy được; riêng ngành shop: filter/sort/phân trang áp dụng **tức thì**, không có nút
   "Áp dụng" riêng (quy ước cốt lõi của mọi template shop trong dự án).
8. **Nội dung động không vỡ layout:** nội dung do admin/khách tự nhập tự do (tên dài, mô tả nhiều
   dòng, ảnh thiếu/sai tỉ lệ, danh sách rỗng) không được đẩy vỡ bố cục — chấm với nội dung DÀI NHẤT
   hợp lý làm trường hợp xấu nhất.
9. **Chuyển động & hiệu ứng:** `.reveal` + `IntersectionObserver` trigger đúng (ở React: observer đặt
   tại `AppShell` toàn cục chứ không lặp lại trong từng component — xem bẫy ở checklist mục 4.5
   dạng khác); animation có ý nghĩa, không lạm dụng; tôn trọng `prefers-reduced-motion`.

### Bước 4 — Xuất báo cáo (theo đúng mẫu dưới)

## Mẫu báo cáo (BẮT BUỘC dùng đúng cấu trúc này)

```
# Đánh giá thẩm mỹ UI/UX — <phạm vi> (<ngày>)

## Sản phẩm đang xét
<Nhóm A/B/C/D + tên site/slug nếu có, Identity Token/font/accent nếu nhóm B/C>

## Tổng quan
<2–4 câu: ấn tượng chung, điểm mạnh nổi bật, rủi ro lớn nhất.>

## Bảng điểm
| Tiêu chí | Mức | Ghi chú 1 dòng |
|---|---|---|
| 1. Hệ thống thị giác | ✅/⚠️/❌ | ... |
| ... (đủ 9 tiêu chí) | | |

## Findings (xếp theo mức nghiêm trọng, nặng nhất trước)
### 🔴 Nghiêm trọng (vỡ/không dùng được)
- **[file:line]** <mô tả vấn đề> → **Màn/breakpoint ảnh hưởng:** <vd 375px portrait>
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
- Nếu đề xuất đụng tới CSS của 1 site khách hàng (nhóm B/C), **tuân thủ rule WebDeploy scope** —
  chỉ sửa trong đúng thư mục `Sources/WebDeploy/[slug]/` hoặc `Sources/templates/web/.../[slug]/`
  của site đang review, không lan sang site khác dù phát hiện bug giống hệt (báo cáo để người dùng
  quyết định bulk-fix).
- Không bịa breakpoint hay token không có trong code. Khi không chắc một giá trị render ra sao,
  nói thẳng là cần xác minh (chạy app + Playwright screenshot ở các kích thước mục tiêu — pattern
  verify đã dùng nhiều lần trong dự án), đừng khẳng định.
- Thành thật: nếu trang vốn đã tốt, báo cáo ngắn và nói rõ "không có vấn đề nghiêm trọng" thay vì
  bịa ra lỗi cho đủ danh sách.

## Giới hạn của chế độ tĩnh (nói cho người dùng biết khi cần)

Review tĩnh bắt được: kích thước cứng gây tràn, bẫy thứ tự/specificity CSS, thiếu trạng thái, tương
phản token, card không canh đáy, nhiều `<h1>` trên 1 trang, vùng chạm nhỏ, nhầm design system giữa
các sản phẩm. Nó **không** thay thế mắt người cho: cảm giác "đẹp" tổng thể, màu render thực tế trên
trình duyệt, hay lỗi chỉ lộ khi có dữ liệu thật/tương tác thật. Khi một nghi vấn chỉ xác nhận được
bằng hình ảnh, hãy đề nghị người dùng chạy app (`npm run dev` hoặc mở trực tiếp file HTML) rồi dùng
Playwright chụp màn ở các breakpoint mục tiêu — đúng cách dự án này đã verify nhiều lần — đừng đoán.
