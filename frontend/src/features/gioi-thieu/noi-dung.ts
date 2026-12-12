/** Câu chữ trang giới thiệu và chính sách (spec trang-gioi-thieu). Sửa câu chữ ở đây, không trong component. */

/** Email liên hệ: cấu hình lúc build. Chưa đặt thì trang ghi "đang cập nhật" (spec: điền trước khi ra mắt). */
export const LIEN_HE_EMAIL = process.env.NEXT_PUBLIC_LIEN_HE_EMAIL?.trim() || null;

export const CAP_NHAT_CHINH_SACH = '13/12/2026';

/** Năm bản quyền ở chân trang. Viết cố định: trang dựng tĩnh (cacheComponents không cho `new Date()` lúc dựng). */
export const NAM_BAN_QUYEN = 2026;

export const HERO = {
  badge: 'Luyện phỏng vấn với AI cho người tìm việc',
  title: 'Luyện phỏng vấn với AI, như ngồi trước người phỏng vấn thật',
  lead:
    'AI hỏi theo vị trí và cấp độ bạn chọn, hỏi tiếp dựa trên câu trả lời, rồi chấm từng tiêu chí theo thang 1–4 kèm lý do ' +
    'và 3 việc cần cải thiện. Bản đầu dành cho dân IT: Backend và Frontend, Intern, Fresher, Junior.',
  stats: [
    { value: '3 buổi', label: 'Miễn phí mỗi ngày' },
    { value: 'Thang 1–4', label: 'Có lý do, trích câu trả lời' },
    { value: 'Việt & English', label: 'Chọn ngôn ngữ mỗi buổi' },
  ],
};

export const TINH_NANG = [
  {
    icon: 'forum',
    title: 'Hỏi và hỏi vặn như người thật',
    body: 'Mỗi câu chính có tới 2 câu hỏi tiếp, bám vào chính điều bạn vừa nói. Dán mô tả công việc để câu hỏi sát vị trí bạn ứng tuyển.',
    meta: 'Hỏi tiếp · Theo mô tả công việc',
  },
  {
    icon: 'fact_check',
    title: 'Nhận xét có lý do',
    body: 'Mỗi tiêu chí một điểm 1–4, kèm lý do và trích câu trả lời làm bằng chứng. Cuối buổi có điểm mạnh và đúng 3 việc cần cải thiện.',
    meta: 'Thang 1–4 · 3 việc cần làm',
  },
  {
    icon: 'trending_up',
    title: 'Thấy mình tiến bộ',
    body: 'Biểu đồ điểm từng tiêu chí qua các buổi, lịch các ngày đã luyện và chuỗi ngày liên tục, để biết nên tập trung vào đâu.',
    meta: 'Biểu đồ · Lịch luyện tập',
  },
];

export const BUOC = [
  { icon: 'tune', title: 'Chọn vị trí và cấp độ', body: 'Backend hay Frontend, Intern, Fresher hay Junior, tiếng Việt hay English, số câu hỏi chính.' },
  { icon: 'chat', title: 'Trả lời từng câu', body: 'Gõ câu trả lời như đang nói với người phỏng vấn. AI hỏi tiếp khi cần làm rõ, hiện tiến độ "Câu x/n".' },
  { icon: 'task_alt', title: 'Nhận nhận xét', body: 'Kết thúc buổi là có điểm từng tiêu chí, điểm mạnh và 3 việc cần cải thiện cho buổi sau.' },
];

export const DU_LIEU = [
  'Chỉ lưu nội dung buổi luyện để chấm điểm và cho bạn xem lại.',
  'Xóa từng buổi hoặc toàn bộ dữ liệu luyện tập bất cứ lúc nào ở trang Tài khoản.',
  'Dữ liệu luyện tập tự xóa sau 180 ngày. Không lưu ghi âm.',
  'Chỉ dành cho người từ 16 tuổi.',
];

export const HOI_DAP = [
  {
    q: 'Có mất phí không?',
    a: 'Không. Mỗi người được luyện 3 buổi mỗi ngày, tính theo giờ Việt Nam. Hết lượt thì quay lại sau 0 giờ.',
  },
  {
    q: 'Có những ngành và vị trí nào?',
    a: 'Bản đầu có Lập trình viên Backend và Frontend, cấp độ Intern, Fresher, Junior. Các ngành khác sẽ thêm dần.',
  },
  {
    q: 'AI có thay được buổi phỏng vấn thật không?',
    a: 'Không. AI giúp bạn quen nhịp hỏi đáp, biết chỗ còn yếu và tập trả lời mạch lạc trước khi vào buổi thật.',
  },
  {
    q: 'Câu trả lời của tôi được gửi đi đâu?',
    a: 'Câu trả lời được gửi tới nhà cung cấp AI (Anthropic) để hỏi tiếp và chấm điểm, chỉ khi bạn đã đồng ý. Chi tiết ở trang Chính sách dữ liệu cá nhân.',
  },
  {
    q: 'Có luyện bằng giọng nói được không?',
    a: 'Hiện bạn trả lời bằng cách gõ chữ. Luyện bằng giọng nói (AI đọc câu hỏi, bạn nói câu trả lời, chấm cả cách nói) đang làm, sắp có.',
  },
];

export const CHINH_SACH: { id: string; title: string; items: string[] }[] = [
  {
    id: 'thu-thap',
    title: 'Dữ liệu chúng tôi thu thập',
    items: [
      'Tài khoản: email, tên, mật khẩu (chỉ lưu dạng đã băm), thời điểm bạn xác nhận đủ 16 tuổi và đồng ý xử lý dữ liệu.',
      'Buổi luyện: vị trí, cấp độ, ngôn ngữ, mô tả công việc nếu bạn dán vào, câu hỏi của AI, câu trả lời của bạn và nhận xét.',
      'Chi phí AI: số token và chi phí của mỗi lần gọi AI, để giới hạn chi phí. Không chứa nội dung câu trả lời.',
      'Chúng tôi không lưu ghi âm, không dùng cookie quảng cáo, không theo dõi bạn trên trang web khác.',
    ],
  },
  {
    id: 'muc-dich',
    title: 'Mục đích sử dụng',
    items: [
      'Tạo câu hỏi, hỏi tiếp và chấm điểm buổi luyện của bạn.',
      'Cho bạn xem lại các buổi đã luyện và tiến bộ qua thời gian.',
      'Giới hạn số buổi mỗi ngày và tổng chi phí AI của hệ thống.',
      'Không bán dữ liệu, không dùng câu trả lời của bạn để quảng cáo.',
    ],
  },
  {
    id: 'ben-xu-ly',
    title: 'Bên xử lý dữ liệu',
    items: [
      'Anthropic (nhà cung cấp mô hình AI Claude) nhận câu trả lời và mô tả công việc của bạn để hỏi tiếp và chấm điểm, chỉ sau khi bạn bấm đồng ý trước buổi luyện đầu tiên.',
      'Khi có tính năng luyện bằng giọng nói, bên xử lý giọng nói sẽ được nêu tên ở đây và trong hộp đồng ý riêng trước khi bạn dùng.',
    ],
  },
  {
    id: 'thoi-gian-luu',
    title: 'Thời gian lưu',
    items: [
      'Dữ liệu buổi luyện được xóa hẳn sau 180 ngày kể từ khi buổi kết thúc.',
      'Bản ghi chi phí AI được giữ tối đa 12 tháng; khi bạn xóa buổi hoặc tài khoản, bản ghi này không còn liên kết với bạn.',
    ],
  },
  {
    id: 'quyen',
    title: 'Quyền của bạn',
    items: [
      'Xem lại mọi buổi luyện của mình ở trang Luyện phỏng vấn.',
      'Xóa một buổi bất kỳ lúc nào.',
      'Xóa toàn bộ dữ liệu luyện tập ở trang Tài khoản (nút "Xóa toàn bộ dữ liệu luyện tập").',
      'Xóa tài khoản: xóa hẳn tài khoản và mọi dữ liệu luyện tập.',
      'Rút lại sự đồng ý bằng cách xóa dữ liệu và ngừng dùng dịch vụ.',
    ],
  },
  {
    id: 'do-tuoi',
    title: 'Độ tuổi',
    items: ['Dịch vụ chỉ dành cho người từ 16 tuổi. Bạn xác nhận điều này khi đăng ký.'],
  },
];
