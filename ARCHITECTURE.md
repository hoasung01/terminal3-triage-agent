# Kiến trúc đề xuất — Issue Triage Agent trên Terminal 3 ADK

Chốt 20/12/2026 (kickoff). SDK đúng tên **T3 Agent Developer Kit (ADK)**,
`@terminal3/t3n-sdk` (bản cài: 5.49.0, không pin version theo docs).
Enclave chỉ TypeScript/JavaScript → **không tái dùng code Python của
Cortensor**, chỉ tái dùng workflow triage qua API.

## Luồng

```
GitHub issue (title+body, có thể từ repo private)
  -> POST /triage  (header x-did: did:t3n:<caller>)
  -> src/server.ts  -> src/triage.ts triageIssue() -> validateVerdict()
  -> verdict JSON {category, priority P0-P3, labels, suggested_assignee,
     next_action, summary}
  -> data/usage.json đếm theo DID -> GET /dashboard + /stats.json
```

- `src/triage.ts`: classifier xác định (deterministic), chạy không cần
  model key; cắm LLM sau cùng schema verdict khi cần. Test:
  issue #42 (CoinGecko 429) -> bug/P1 — đã xanh 20/12.
- `src/agent.ts`: kết nối T3N bằng `T3nClient` + `fetchTrustedManifest`
  (trustAnchor bắt buộc) + `loadWasmComponent`, xác thực ETH.
  - `npm run connect` — in `Connected as: did:t3n:...`
  - `npm run setup [-- --fund-agent]` — Organisation (tái dùng
    `ORG_DID`/`myOrgs()` trước, tạo mới chỉ khi chưa có vì tạo org
    không idempotent) -> `createAgent` (bỏ qua nếu đã có `AGENT_DID`;
    apiKey chỉ hiện 1 lần, ghi vào `.env` 0600, không in log) ->
    `fundAgent(agentDid, toBaseUnits(5))` từ số dư của Ito (số dư org
    = 0, không dùng `initialCredits`).
  - `npm run register` — metadata agent công khai; xác minh thủ công
    1–2 ngày làm việc qua team T3, nên đăng ký trước 22/12.

## Vì sao hợp tiêu chí chấm (tương đối, không ngưỡng tối thiểu)

- **Traction 80%:** credit tiêu thụ trên các unique DID + dashboard.
  Mỗi lần triage gắn với DID người gọi qua header `x-did` tự khai;
  `/stats.json` cho tổng số issue + số DID riêng là bằng chứng sử
  dụng tự báo cáo (self-reported, chưa xác thực) — số chính thức là
  credit tiêu thụ trên T3 Network. Log usage chỉ lưu
  {at, did, category, priority}, không lưu title/body. Phạm vi khóa
  trong SPEC.md.
- **Visibility 20%:** follow X @terminal3io, join Developer TG,
  bài đăng tag @terminal3io (cần Ito duyệt nguyên văn trước khi đăng).
- Không có bảng chia 1st/2nd (pool $1.800 top 2), không ngưỡng
  credit/DID, không video pitch 2–3 phút. Nộp: link repo + video demo.
  Nộp = cấp Terminal 3 quyền thương mại đầy đủ để marketing/publish
  giải pháp; IP vẫn của Ito.

## Blocker duy nhất để chạy thật

API key T3 (1.000 credit miễn phí): Ito đăng nhập email công việc tại
https://www.terminal3.io/claim-page, key chỉ hiện 1 lần và là private
key của ví ETH đăng ký → cấp qua form bảo mật, không dán vào chat.
Có key là chạy ngay: connect -> setup --fund-agent -> register.

Deadline nộp: 24/12/2026 22:59 VN. Không submit/đăng bài khi chưa có
Ito duyệt.
