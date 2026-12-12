# Giọng nói: AI hỏi bằng giọng, nghe câu trả lời, chấm cách nói
Trạng thái: **Nháp** (2026-12-13). **Chưa duyệt được** cho tới khi có kết quả bài đo `spikes/voice`
(SRS v2 mục 4.2: phải đo STT trước khi chốt spec). Các chỗ phụ thuộc bài đo ghi **[chờ đo]**.

## Mục tiêu
Phỏng vấn thật là nói, không phải gõ. Người tìm việc cần tập trả lời thành lời: nghe câu hỏi, nói câu trả lời, và biết mình nói
nhanh hay chậm, có nhiều "ờ, à", có ngập ngừng lâu không. Tính năng này thêm **buổi luyện bằng giọng nói** bên cạnh buổi chữ đã có
(tính năng 1): AI đọc câu hỏi, người dùng nói, hệ thống chuyển lời nói thành chữ rồi đi tiếp đúng luồng hỏi đáp, hỏi tiếp, chấm
điểm hiện có; nhận xét có thêm tiêu chí "Cách nói". Âm thanh chỉ xử lý tạm, không lưu (Nghị định 13).
Đáp ứng SRS v2 FR-30, FR-31, FR-32, FR-33; NFR-01 (tiếng AI đầu tiên P95 < 1,5 giây), NFR-21.

## Phạm vi
Có:
- Chọn **Hình thức: Chữ / Giọng nói** ở trang thiết lập buổi. Mặc định Chữ (rẻ, không cần micro).
- Hộp đồng ý riêng cho giọng nói (lần đầu): nêu tên bên xử lý giọng nói **[chờ đo: Google, hoặc Google + ElevenLabs]**, nói rõ
  không lưu âm thanh, chỉ lưu bản chữ và chỉ số cách nói. Sau đó trình duyệt mới xin quyền micro.
- Phòng luyện giọng nói (màn Stitch #13 phần giọng nói): AI đọc câu hỏi thành tiếng, chữ hiện song song; nút micro to;
  sóng âm khi đang nói; tự nhận biết nói xong (ngừng khoảng 1 giây) và nút "Xong" để chốt tay; bản chữ câu trả lời hiện ngay để
  người dùng thấy máy nghe được gì.
- **Luôn gõ được**: ô nhập chữ vẫn ở đó trong buổi giọng nói (FR-31). Micro bị từ chối, trình duyệt không hỗ trợ, hoặc dịch vụ giọng
  nói lỗi → chuyển sang gõ cho lượt đó, buổi không mất.
- Chỉ số cách nói cho mỗi câu trả lời bằng giọng: tốc độ (từ/phút), số từ đệm, số khoảng lặng dài (> 3 giây), thời lượng nói.
- Nhận xét buổi giọng nói: thêm tiêu chí **"Cách nói"** (1–4, có lý do, dựa trên chỉ số + bản chữ) và khối chỉ số trung bình của buổi.
- Nghe lại câu hỏi (phát lại tiếng AI của lượt hiện tại; tạo lại tiếng, không lưu file).
- Ghi chi phí giọng nói vào `ai_usage` (giây nghe, số ký tự đọc) và tính vào trần ngân sách tháng.
- Tiếng Việt và tiếng Anh, theo ngôn ngữ buổi đã chọn.

Không:
- Lưu, tải xuống, hay nghe lại **giọng của người dùng** (vi phạm FR-33).
- Ngắt lời AI khi AI đang đọc (barge-in). Bản đầu: AI đọc xong mới mở micro; người dùng bấm "Bỏ qua" để dừng tiếng AI.
- Chấm phát âm, ngữ điệu, cảm xúc giọng (cần phân tích âm thanh, đắt và khó; để sau).
- Video, camera, LiveKit (một người nói với máy chủ, WebSocket là đủ; xem mục Hướng làm).
- Chọn giọng đọc của AI, chỉnh tốc độ đọc (bản đầu một giọng mỗi ngôn ngữ; có thể thêm sau bằng cấu hình).
- Vòng code (tính năng 5), gói trả phí (tính năng 6).
- Ứng dụng di động riêng; chỉ web (Chrome, Edge, Safari bản mới, cả trên điện thoại).

## Hướng làm (đã cân nhắc)
1. **Trình duyệt → WebSocket → backend → nhà cung cấp** (đề xuất). Trình duyệt thu âm, chỉ gửi khi đang có tiếng (phát hiện khoảng
   lặng ngay trên trình duyệt); backend chuyển tiếp sang STT, nhận chữ, chạy luồng hỏi đáp hiện có, đẩy câu AI từng cụm sang TTS và
   gửi âm thanh về. Khóa API chỉ ở máy chủ; đo và ghi chi phí được; âm thanh chỉ nằm trong bộ nhớ. Đúng cách bộ đo `spikes/voice` đo.
2. **Nhận giọng có sẵn của trình duyệt** (Web Speech API, miễn phí). Loại: Chrome gửi âm thanh sang Google ngoài tầm kiểm soát của
   mình (không cam kết được Nghị định 13), Firefox không có, chất lượng tiếng Việt và thuật ngữ IT không đo được, không lấy được
   mốc thời gian từng từ để tính chỉ số.
3. **LiveKit** (có trong `infra/`). Loại cho bản đầu: thiết kế cho nhiều người gọi video, thêm một máy chủ phải vận hành trên một
   máy nhỏ (NFR-23); một người nói với máy chủ không cần. Giữ cấu hình, quyết bỏ ở spec dọn dẹp.

## Luồng người dùng
1. Thiết lập buổi → chọn Giọng nói → bấm Bắt đầu. Lần đầu: hộp đồng ý giọng nói → trình duyệt hỏi quyền micro.
2. Phòng luyện mở: AI đọc câu 1 (chữ hiện dần cùng lúc). Đọc xong → micro tự bật, hiện "Đang nghe…".
3. Người dùng nói. Chữ tạm hiện dần (bản nháp của STT). Ngừng khoảng 1 giây hoặc bấm "Xong" → chốt câu trả lời.
4. Bản chữ cuối hiện thành bong bóng của người dùng, kèm nhãn nhỏ: "132 từ/phút · 4 từ đệm". Người dùng bấm "Nói lại" trong
   3 giây đầu nếu máy nghe sai nhiều (bỏ bản vừa rồi, chưa gửi cho AI) **[đề xuất, xem câu hỏi mở 4]**.
5. AI trả lời bằng giọng (hỏi tiếp hoặc câu chính kế), quay lại bước 3. Hết câu hoặc bấm "Kết thúc" → chấm như buổi chữ.
6. Nhận xét: các tiêu chí của vị trí + "Cách nói"; khối chỉ số trung bình; mỗi câu trả lời trong lịch sử buổi có nhãn chỉ số.

Trường hợp lỗi:
- Từ chối micro / không có micro / trình duyệt không hỗ trợ → thông báo, buổi chạy tiếp bằng gõ chữ (AI vẫn đọc nếu loa được).
- STT lỗi hoặc mất kết nối giữa câu → "Không nghe được, bạn nói lại hoặc gõ nhé"; không gửi bản dở cho AI.
- TTS lỗi → chữ vẫn hiện đủ, bỏ tiếng của lượt đó.
- Câu trả lời nói dài quá 3 phút → tự chốt (giới hạn chi phí, tương ứng giới hạn 4.000 ký tự của buổi chữ).
- Hết trần ngân sách giữa buổi giọng nói → như buổi chữ (503, vẫn được chấm); hết riêng phần giọng → chuyển sang chữ.
- Đóng tab giữa chừng → buổi giữ nguyên như buổi chữ (quay lại tiếp tục được, 24 giờ thì `ABANDONED`).

## Dữ liệu
Migration mới (không sửa migration cũ). **Không** có bảng hay cột chứa âm thanh.
- `practice_sessions.mode` enum `TEXT | VOICE`, mặc định `TEXT` (buổi cũ là TEXT).
- `practice_turns.input` enum `TEXT | VOICE`, nullable (chỉ lượt USER): người dùng gõ hay nói lượt đó.
- `practice_turns.speech_metrics` jsonb, nullable (chỉ lượt USER nói):
  `{ durationSec, wordCount, wordsPerMinute, fillerCount, fillers: {"ờ": 2, "kiểu như": 1}, longPauseCount, longestPauseSec }`.
- Tiêu chí "Cách nói": **[câu hỏi mở 1]** đề xuất thêm vào `rubric_criteria` với cột mới `applies_to` (`ALL | VOICE`), key
  `delivery`; buổi chữ không chấm tiêu chí này. Trang Tiến bộ tự hiện thêm đường "Cách nói" (điểm buổi chữ để trống, đã xử lý).
- `ai_usage`: thêm `purpose` `STT | TTS`; thêm cột `audio_ms` và `characters` (nullable); `model` ghi tên dịch vụ
  (ví dụ `google-chirp-3`). Token = 0 cho hai loại này. Chi phí tính từ đơn giá cấu hình (không viết cứng).
- Danh sách từ đệm là cấu hình theo ngôn ngữ (vi: ờ, ừ, à, ừm, kiểu như, thì là, nói chung là…; en: um, uh, like, you know, I mean),
  không viết cứng trong hàm tính.
- Xóa buổi / xóa toàn bộ dữ liệu / job 180 ngày: chỉ số cách nói đi theo lượt (đã xóa dây chuyền), không cần thêm gì.

## Backend
- `backend/src/speech/`: interface `SpeechToText` (mở luồng, đẩy khối âm thanh, nhận chữ tạm/chữ cuối kèm mốc thời gian từng từ)
  và `TextToSpeech` (đẩy cụm câu, nhận khối âm thanh). Bản thật **[chờ đo: Google, hoặc ElevenLabs cho STT]**; bản giả
  (`FakeSpeech…`) dùng khi không có khóa, như `FakeAiProvider`, để chạy dev và test không tốn tiền.
- Mọi lời gọi giọng nói đi qua `SpeechService` (giống `AiService`): kiểm tra trần ngân sách trước, ghi `ai_usage` sau.
- Hàm thuần `speech-metrics.ts`: từ danh sách từ + mốc thời gian → chỉ số (unit test kỹ: tiếng Việt nhiều âm tiết, từ đệm hai chữ,
  khoảng lặng đầu/cuối không tính).
- WebSocket `/ws/practice-sessions/:id/voice` (`@nestjs/websockets`, adapter `ws`), xác thực bằng JWT khi bắt tay; chỉ chủ buổi;
  buổi phải `VOICE` và `IN_PROGRESS`. Tin nhắn (JSON + khối nhị phân):
  - client → server: `audio` (PCM 16 kHz mono, khối 100 ms), `end_of_speech` (bấm "Xong"), `text_answer` (gõ chữ), `skip_tts`.
  - server → client: `transcript_partial`, `transcript_final` (kèm chỉ số), `ai_delta` (chữ AI dần), `tts_audio`, `turn_done`,
    `error` (mã lỗi, không có lỗi thô của nhà cung cấp, NFR-12).
- Lượt AI phải **stream** (chữ ra dần) để đẩy cụm câu đầu sang TTS sớm. Hiện `POST .../answers` trả cả lượt một lần
  (FR-07 còn ghi "cần cập nhật"): phần này phải làm trước, dùng chung cho buổi chữ.
- Âm thanh: chỉ giữ trong bộ nhớ của kết nối, không ghi đĩa, không log; đóng kết nối là bỏ. Có test kiểm tra không có cột/bảng/file âm thanh.
- Đo độ trễ (NFR-03): mốc "ngừng nói" (chữ cuối) → mốc gửi khối `tts_audio` đầu tiên; lưu vào log có cấu trúc hoặc cột mới.
- Prompt chấm: thêm chỉ số cách nói của từng câu vào khối dữ liệu; tiêu chí `delivery` chỉ có khi buổi là VOICE.

## Frontend
- Trang thiết lập: thêm `ChoiceGroup` "Hình thức" (Chữ / Giọng nói, dòng phụ "Cần micro"). Giọng nói chỉ hiện khi trình duyệt có
  micro API.
- Phòng luyện: thêm chế độ giọng nói vào `practice-room.tsx` (không tạo phòng thứ hai): nút micro, trạng thái
  (AI đang nói / Đang nghe / Đang xử lý), sóng âm, chữ tạm, "Xong", "Bỏ qua", "Nghe lại", ô gõ chữ thu gọn.
- Thu âm bằng `AudioWorklet` → 16 kHz mono; phát hiện có tiếng/khoảng lặng ngay trên trình duyệt; phát tiếng AI bằng Web Audio.
- Bong bóng của người dùng có nhãn chỉ số; nhận xét có khối "Cách nói".
- Truy cập được bằng bàn phím (Space giữ để nói **[câu hỏi mở 3]**), có chữ cho mọi thứ AI nói (người khiếm thính vẫn dùng được).
- Mobile 390px: nút micro to ở đáy, không đè tin nhắn cuối (bài học từ tính năng 1).

## Giới hạn
- Hạn mức: **[câu hỏi mở 2]** đề xuất buổi giọng nói tính chung 3 buổi/ngày, trong đó tối đa 1 buổi giọng nói/ngày
  (`VOICE_DAILY_LIMIT=1`), vì đắt gấp 5–9 lần buổi chữ.
- Ngân sách: SRS NFR-09a chốt "bản đầu chỉ trả tiền Claude". Làm tính năng này là **đổi quyết định đó**: cần chốt trần riêng cho
  giọng nói hay dùng chung 20 USD/tháng **[câu hỏi mở 2]**. Bật cảnh báo ngân sách 50%/80% bên Google Cloud.
- Mỗi câu trả lời nói tối đa 3 phút; mỗi buổi tối đa như buổi chữ (≤ 8 câu chính × 3 lượt).
- Chỉ gửi âm thanh khi có tiếng (tiết kiệm phí STT tính theo giây).
- Độ trễ: ngừng nói → tiếng AI đầu tiên P95 < 1,5 giây (NFR-01) **[chờ đo: bài đo cho biết có đạt không]**.

## Tiêu chí nghiệm thu
- [ ] Thiết lập buổi chọn được Giọng nói; trình duyệt không có micro thì không hiện lựa chọn này.
- [ ] Lần đầu chọn Giọng nói hiện hộp đồng ý nêu tên bên xử lý; chưa đồng ý thì không mở micro, không gửi âm thanh.
- [ ] AI đọc câu hỏi thành tiếng, chữ hiện cùng lúc; "Bỏ qua" dừng tiếng; "Nghe lại" đọc lại câu hiện tại.
- [ ] Nói xong (ngừng ~1 giây hoặc bấm "Xong") → bản chữ hiện thành câu trả lời và AI hỏi tiếp/hỏi câu kế, như buổi chữ.
- [ ] Từ chối micro → buổi chạy tiếp bằng gõ chữ, không lỗi.
- [ ] STT lỗi giữa câu → báo nói lại hoặc gõ; không có câu trả lời dở nào được gửi cho AI hay lưu vào DB.
- [ ] Trong buổi giọng nói vẫn gõ được câu trả lời bất kỳ lúc nào; lượt đó `input = TEXT`, không có chỉ số cách nói.
- [ ] Mỗi câu trả lời bằng giọng có `speech_metrics` đúng (unit test: tốc độ, từ đệm một và hai chữ, khoảng lặng > 3 giây).
- [ ] Nhận xét buổi giọng nói có tiêu chí "Cách nói" 1–4 kèm lý do; buổi chữ không có tiêu chí này.
- [ ] Trang Tiến bộ hiện đường "Cách nói" chỉ với các buổi giọng nói.
- [ ] Không có bảng, cột hay file nào chứa âm thanh; log không có âm thanh hay nội dung câu trả lời (test kiểm tra schema + thư mục tạm).
- [ ] Mỗi đoạn STT/TTS ghi một dòng `ai_usage` có `audio_ms`/`characters` và chi phí; vượt trần → không gọi dịch vụ giọng nói.
- [ ] Hạn mức giọng nói/ngày đúng theo cấu hình; buổi thứ vượt mức trả 429.
- [ ] WebSocket từ chối khi thiếu JWT, sai chủ buổi (404 như REST), buổi chữ, buổi đã kết thúc.
- [ ] Không có khóa dịch vụ giọng nói → dùng bản giả, dev và toàn bộ test chạy được không tốn tiền.
- [ ] Playwright 1366/390 với micro giả của Chromium: đi hết một buổi giọng nói; so ảnh Stitch #13.
- [ ] Đo trên máy thật từ Việt Nam: ngừng nói → tiếng AI đầu tiên, P95 < 1,5 giây trên 20 lượt.

## Câu hỏi mở
1. **Tiêu chí "Cách nói" nằm ở đâu?** Đề xuất: là một tiêu chí trong cấu hình (cột `applies_to = VOICE`) để trang Tiến bộ tự vẽ
   và thêm ngành khác không phải sửa code. Cách khác: khối riêng ngoài thang tiêu chí (đơn giản hơn nhưng không vào biểu đồ).
2. **Hạn mức và ngân sách.** Đề xuất: tối đa 1 buổi giọng nói/ngày (trong 3 buổi), dùng chung trần 20 USD/tháng nhưng thêm
   trần riêng cho giọng nói (ví dụ 10 USD) để buổi chữ không bị giọng nói ăn hết. Cần con số của bạn.
3. **Cách mở micro:** tự bật khi AI đọc xong (đề xuất, giống nói chuyện thật) hay bấm giữ để nói (chắc chắn hơn ở chỗ ồn,
   tốn ít phí STT hơn)?
4. **"Nói lại" trước khi gửi:** có cho bỏ bản vừa nói không? Có thì giống luyện tập hơn, nhưng khác phỏng vấn thật và tốn thêm phí STT.
5. **[chờ đo] Nhà cung cấp:** A (Google cả STT + TTS, ≈ 0,28 USD/buổi) hay B (ElevenLabs STT + Google TTS, ≈ 0,16 USD/buổi).
   B chỉ hợp lệ nếu có cam kết không lưu âm thanh; README bộ đo ghi ElevenLabs mặc định lưu, chế độ không lưu chỉ cho doanh nghiệp.
6. **[chờ đo] Thuật ngữ IT:** nếu STT hay nghe sai "Redis", "JWT"… có cần gửi danh sách thuật ngữ theo vị trí cho STT
   (phrase hints) không; nếu TTS đọc sai, chấp nhận hay viết lại cách đọc trong prompt.
7. Bài đo chỉ có giọng của một người. Có nhờ thêm người giọng Trung, Nam đọc không, hay chấp nhận và đo lại sau khi ra mắt?
