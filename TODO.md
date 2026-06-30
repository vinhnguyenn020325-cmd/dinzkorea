# TODO - DinZ Korea audit & isolation upgrade

## Phase A — Xóa Google Translate + disable AI code paths

- [ ] server.js: xóa logic gọi translate.googleapis.com trong POST /api/translate-words
- [ ] server.js: đảm bảo POST /api/translate-words chỉ tra cứu nội bộ từ dictionary/local vocab; nếu không có trả "Chưa dịch"
- [ ] books-ui.js: xóa auto-translate call /api/translate-words
- [ ] topik-upload-ui.js: xóa auto-translate call /api/translate-words
- [ ] xóa/vô hiệu hóa các file AI connector/engine còn lại: openai-connector.js, vector_store.js, offline-answer-engine.js, offline-ai-core.js (nếu còn import)

## Phase B — User isolation đúng contract /api/user/\*

- [ ] server.js: loại bỏ các route TOPIK đọc kho chung (knowledge-db/topik_questions.json ...)
- [ ] server.js: gắn auth middleware bắt buộc cho toàn bộ endpoints dữ liệu per-user
- [ ] server.js: thêm/chuẩn hóa endpoints theo contract:
  - [ ] POST /api/auth/register, POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me
  - [ ] POST /api/user/books/upload, GET /api/user/books, DELETE /api/user/books/:filename
  - [ ] POST /api/user/topik/upload, POST /api/user/topik/save-questions, GET /api/user/topik/uploaded-exams, GET /api/user/topik/full/:examKey, DELETE /api/user/topik/exams/:examKey
- [ ] topik-ui.js: đổi các fetch sang /api/user/topik/\* và luôn gửi Authorization header
- [ ] chat-search UI: đảm bảo không dùng POST /api/search (global)

## Phase C — Migration script

- [ ] scripts/migrate-to-private-knowledge-user.js
- [ ] migrate TOPIK/questions từ knowledge-db sang private-knowledge-user/{userId} khi có mapping chắc chắn
- [ ] migrate books/vocab/grammar/flashcards/quiz-results/search-logs theo schema mới

## Phase D — UI/UX

- [ ] style.css: chuyển sang light theme mặc định (không dark mặc định)
- [ ] dashboard.html + các JS: đổi text "AI Chat" -> "Tra cứu thông minh"
- [ ] chat.js/scripts: chỉ hiển thị tra cứu (không AI)

## Testing & Security

- [ ] Test commands (smoke tests)
- [ ] Security checklist
- [ ] User isolation checklist
- [ ] Deploy checklist
