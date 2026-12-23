# SPEC.md — Issue Triage Agent, Terminal 3

Chốt 21/12/2026 theo playbook vibe coding chuẩn chỉnh (spec-driven),
Ito đã duyệt đưa vào repo. Mốc: đăng ký agent 21/12, nộp 23/12,
hạn chót 24/12 22:59 VN (24/12 chỉ làm buffer kiểm tra bài đã live).

## 0. Đọc ngược từ thang điểm

- Traction 80%: credit tiêu thụ trên unique DID + dashboard bằng chứng.
- Visibility 20%: follow @terminal3io, Developer Telegram, bài X tag
  @terminal3io (Ito duyệt nguyên văn).
- Pool $1.800 top 2, không ngưỡng tối thiểu, không video pitch.
  Nộp: link repo + video demo. Nộp = cấp quyền thương mại marketing,
  IP vẫn của Ito.

## 1. Core User Flow (demo 3 phút, từng bước bấm)

1. Mở dashboard: thấy ngay 2 số lớn — tổng issue đã triage, số DID
   riêng (tự báo cáo). Đây là wow moment cho tiêu chí 80%.
2. Bấm "Dùng dữ liệu mẫu" (issue #42 CoinGecko 429) → verdict hiện
   bug / P1 / labels / next_action trong vài giây.
3. Gửi thêm 1 issue thật qua POST /triage với x-did khác → số DID
   riêng tăng ngay trên dashboard.
4. Chốt: agent identity trên T3 Network (TEE), issue repo private
   không lộ ra ngoài; /stats.json là bằng chứng traction nộp kèm,
   số chính thức là credit tiêu thụ trên T3 Network.

## 2. AI Pipeline

- Input: {title, body} + header x-did.
- Code thường: classifier xác định trong src/triage.ts +
  validateVerdict() kiểm schema trước khi trả. Không model key.
- AI (sau, nếu cắm LLM): chỉ phân loại/tóm tắt, trả đúng schema
  verdict {category, priority P0-P3, labels, suggested_assignee,
  next_action, summary}; code validate lại, sai schema thì lỗi rõ.
- Không bịa số: mọi số trên dashboard đếm từ usage thật.
- Privacy: log usage chỉ lưu {at, did, category, priority} —
  không lưu title/body/verdict thô (đã sửa 21/12).

## 3. Tech Stack khóa cứng

- TypeScript, @terminal3/t3n-sdk 5.49.0 (bản đã cài), Node http
  server thuần, dashboard HTML tĩnh. Không thêm framework/database.
- Key T3 chỉ trong .env (0600), không commit, không dán chat,
  không có key ở frontend.

## 4. Out-of-Scope — không làm trước 24/12

- Login/admin/settings, database, LLM thật, tích hợp GitHub webhook,
  giao diện nhiều trang, tính năng ngoài triage + traction.
- Không đăng X / nộp DoraHacks khi Ito chưa duyệt nguyên văn.

## 5. Acceptance Tests (chạy trước khi quay demo 23/12)

- [x] npm test xanh: issue #42 → bug/P1
- [x] Case phụ trong test: feature/question/docs ra đúng category,
      body thiếu vẫn triage được; title rỗng → 400 "title required",
      JSON sai → 400 (kiểm bằng curl 21/12)
- [x] Dashboard: fetch /stats.json lỗi thì hiện thông báo, không
      kẹt "Loading…" mãi
- [x] Nút "Dùng dữ liệu mẫu" chạy không cần key, không cần mạng ngoài
- [ ] Mobile 390px + desktop: chụp và xem thật trước khi quay demo
- [x] .env và data/usage.json nằm trong .gitignore
- [ ] connect → setup → register chạy thật sau khi có key;
      agentDid ghi lại, trạng thái xác minh thủ công rõ ràng

## 6. Privacy và traction — đã sửa/ghi trung thực 21/12

1. **Privacy:** server chỉ ghi {at, did, category, priority} vào
   data/usage.json; title/body không được lưu, khớp pitch triage
   repo private trong TEE không lộ dữ liệu.
2. **Traction tự khai:** x-did là header người gọi tự ghi, ai cũng
   giả được DID. Dashboard, /stats.json, README và ARCHITECTURE ghi
   rõ số DID là tự báo cáo (self-reported); số chính thức là credit
   tiêu thụ trên T3 Network. Không trình bày số DID như đã xác thực.

## 7. Demo Fallback

- Video demo quay sẵn bản chạy local (không cần key) làm dự phòng
  nếu T3 verify chậm hoặc mạng chết lúc chấm.
- Kịch bản 3 phút theo đúng 4 bước ở mục 1; quay trước 23/12,
  Ito duyệt bản nộp + bài X trong cùng một lượt, chừa 24/12 làm buffer.
