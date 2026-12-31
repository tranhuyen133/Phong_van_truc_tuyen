/** Câu chữ trang giới thiệu và chính sách (spec trang-gioi-thieu). Sửa câu chữ ở đây, không trong component. */

/** Email liên hệ: cấu hình lúc build. Chưa đặt thì trang ghi "đang cập nhật" (spec: điền trước khi ra mắt). */
export const LIEN_HE_EMAIL = process.env.NEXT_PUBLIC_LIEN_HE_EMAIL?.trim() || null;

/**
 * Đã bán gói Pro thật chưa. Trang dựng tĩnh và không gọi API nên là cờ lúc build: chỉ đặt "true" khi backend đã có khóa payOS.
 */
export const MO_BAN_PRO = process.env.NEXT_PUBLIC_MO_BAN_PRO === 'true';

export const CAP_NHAT_CHINH_SACH = '30/12/2026';

/** Năm bản quyền ở chân trang. Viết cố định: trang dựng tĩnh (cacheComponents không cho `new Date()` lúc dựng). */
export const NAM_BAN_QUYEN = 2026;

export const HERO = {
  badge: 'Luyện phỏng vấn với AI cho người tìm việc',
  title: 'Luyện phỏng vấn với AI, như ngồi trước',
  /** Phần cuối tiêu đề, gạch chân vàng. */
  titleNhan: 'người phỏng vấn thật',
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
  {
    icon: 'rate_review',
    title: 'Góp ý CV',
    body: 'Tải CV lên, AI chỉ ra từng câu nên sửa và gợi ý cách viết lại. Dán mô tả công việc để biết CV còn thiếu gì. AI cũng hỏi được theo chính CV của bạn.',
    meta: 'PDF · DOCX · Từng câu một',
  },
  {
    icon: 'edit_note',
    title: 'Thư xin việc theo mô tả công việc',
    body: 'AI viết nháp từ CV bạn đã lưu và tin tuyển dụng, không thêm điều CV không có. Bạn sửa ngay trên trang rồi sao chép.',
    meta: 'Tiếng Việt · English',
  },
  {
    icon: 'code',
    title: 'Vòng code cho dân IT',
    body: 'Nhận một đề, viết code ngay trên trình duyệt, chạy thử với test rồi nộp bài. Sau đó AI hỏi về cách làm của bạn như vòng kỹ thuật thật.',
    meta: 'Python · JavaScript',
  },
];

export const BUOC = [
  { icon: 'tune', title: 'Chọn vị trí và cấp độ', body: 'Backend hay Frontend, Intern, Fresher hay Junior, tiếng Việt hay English, số câu hỏi chính.' },
  { icon: 'chat', title: 'Trả lời từng câu', body: 'Gõ câu trả lời như đang nói với người phỏng vấn. AI hỏi tiếp khi cần làm rõ, hiện tiến độ "Câu x/n".' },
  { icon: 'task_alt', title: 'Nhận nhận xét', body: 'Kết thúc buổi là có điểm từng tiêu chí, điểm mạnh và 3 việc cần cải thiện cho buổi sau.' },
];

/**
 * Hai gói ở mục "Bảng giá". Trang tĩnh nên số liệu viết tay: đổi `plans`, `PRACTICE_DAILY_LIMIT` hoặc hạn mức CV ở backend thì
 * sửa cả ở đây.
 */
export const GOI = {
  free: {
    name: 'Miễn phí',
    price: '0 đ',
    features: ['3 buổi mỗi ngày', '2 lượt AI cho CV mỗi ngày (chấm CV, thư xin việc), 10 lượt viết lại đoạn thư', 'Hỏi đáp và vòng code, nhận xét thang 1–4'],
  },
  pro: {
    name: 'Pro 30 ngày',
    price: '99.000 đ',
    period: '/ 30 ngày',
    features: ['10 buổi mỗi ngày', '10 lượt AI cho CV mỗi ngày (chấm CV, thư xin việc), 50 lượt viết lại đoạn thư', 'Không tự gia hạn, không trừ tiền định kỳ'],
  },
};

export const DU_LIEU = [
  'Chỉ lưu nội dung buổi luyện và CV bạn tải lên, để chấm điểm, góp ý và cho bạn xem lại.',
  'Email và số điện thoại trong CV được ẩn trước khi gửi AI. Không lưu file CV gốc.',
  'Xóa từng buổi, từng CV, hoặc toàn bộ dữ liệu ở trang Tài khoản bất cứ lúc nào.',
  'Buổi luyện và CV tự xóa sau 180 ngày. Không lưu ghi âm.',
  'Chỉ dành cho người từ 16 tuổi.',
];

/** Câu trả lời "Có mất phí không?" tùy đã bán Pro chưa. */
export const HOI_PHI = {
  q: 'Có mất phí không?',
  chuaBan: 'Không. Mỗi người được luyện 3 buổi mỗi ngày, tính theo giờ Việt Nam. Hết lượt thì quay lại sau 0 giờ.',
  daBan:
    'Bạn luyện miễn phí 3 buổi mỗi ngày, tính theo giờ Việt Nam. Muốn luyện nhiều hơn thì mua gói Pro 30 ngày; ' +
    'gói không tự gia hạn, hết hạn bạn về lại gói miễn phí.',
};

export const HOI_DAP = [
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
    a: 'Câu trả lời được gửi tới nhà cung cấp AI (Anthropic) để hỏi tiếp và chấm điểm, chỉ khi bạn đã đồng ý. CV cũng vậy, với lần đồng ý riêng. Chi tiết ở trang Chính sách dữ liệu cá nhân.',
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
      'Buổi luyện: vị trí, cấp độ, ngôn ngữ, mô tả công việc nếu bạn dán vào, câu hỏi của AI, câu trả lời hoặc code bạn nộp, và nhận xét.',
      'CV (nếu bạn tải lên): phần chữ đọc từ CV, các mục AI tách ra và bạn đã sửa, điểm và góp ý của AI, mô tả công việc bạn dán vào. Chúng tôi không lưu file gốc; email và số điện thoại trong phần chữ được ẩn, và lưu riêng ở thẻ liên hệ của CV (cùng địa điểm, link nếu bạn điền) để bạn xem và sửa.',
      'Mô tả công việc bạn lưu lại để dùng nhiều lần: tên vị trí, công ty, nội dung.',
      'Thư xin việc do AI viết nháp không được lưu.',
      'Thanh toán (nếu bạn mua gói Pro): mã đơn, gói, số tiền, trạng thái, thời điểm. Chúng tôi không lưu số tài khoản hay tên người chuyển.',
      'Chi phí AI: số token và chi phí của mỗi lần gọi AI, để giới hạn chi phí. Không chứa nội dung câu trả lời.',
      'Chúng tôi không lưu ghi âm, không dùng cookie quảng cáo, không theo dõi bạn trên trang web khác.',
    ],
  },
  {
    id: 'muc-dich',
    title: 'Mục đích sử dụng',
    items: [
      'Tạo câu hỏi, hỏi tiếp và chấm điểm buổi luyện của bạn.',
      'Tách thông tin từ CV, chấm điểm và góp ý CV, viết nháp và viết lại từng đoạn thư xin việc, đặt câu hỏi theo CV khi bạn yêu cầu.',
      'Kích hoạt gói Pro bạn đã mua và đối soát thanh toán.',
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
      'Anthropic cũng nhận nội dung CV của bạn, chỉ sau khi bạn bấm đồng ý riêng cho CV. Email và số điện thoại được ẩn trước khi gửi, thông tin ở thẻ liên hệ không được gửi; họ tên và các thông tin khác bạn ghi trong CV vẫn có trong phần được gửi, nên hãy bỏ những gì bạn không muốn gửi trước khi tải lên.',
      'payOS (cổng thanh toán) xử lý việc chuyển khoản khi bạn mua gói Pro. Chúng tôi gửi mã đơn và số tiền, không gửi email hay họ tên của bạn.',
      'Khi có tính năng luyện bằng giọng nói, bên xử lý giọng nói sẽ được nêu tên ở đây và trong hộp đồng ý riêng trước khi bạn dùng.',
    ],
  },
  {
    id: 'thoi-gian-luu',
    title: 'Thời gian lưu',
    items: [
      'Dữ liệu buổi luyện được xóa hẳn sau 180 ngày kể từ khi buổi kết thúc.',
      'CV và góp ý của CV được xóa hẳn sau 180 ngày kể từ lần sửa cuối.',
      'Mô tả công việc đã lưu được xóa hẳn sau 180 ngày kể từ lần sửa cuối, nếu không còn CV nào gắn với nó.',
      'Đơn thanh toán được giữ 10 năm để đối chiếu kế toán; khi bạn xóa tài khoản, đơn không còn liên kết với bạn.',
      'Bản ghi chi phí AI được giữ tối đa 12 tháng; khi bạn xóa buổi hoặc tài khoản, bản ghi này không còn liên kết với bạn.',
    ],
  },
  {
    id: 'quyen',
    title: 'Quyền của bạn',
    items: [
      'Xem lại mọi buổi luyện của mình ở trang Luyện phỏng vấn.',
      'Xóa một buổi bất kỳ lúc nào.',
      'Xóa từng CV ở trang CV của tôi; góp ý của CV đó bị xóa theo.',
      'Xóa toàn bộ dữ liệu luyện tập, gồm cả CV và mô tả công việc đã lưu, ở trang Tài khoản (nút "Xóa toàn bộ dữ liệu luyện tập").',
      'Xóa tài khoản: xóa hẳn tài khoản, mọi dữ liệu luyện tập và CV.',
      'Rút lại sự đồng ý bằng cách xóa dữ liệu và ngừng dùng dịch vụ.',
    ],
  },
  {
    id: 'ung-vien',
    title: 'Nếu bạn là ứng viên được mời phỏng vấn',
    items: [
      'Tổ chức mời bạn dùng dịch vụ này để hẹn lịch. Họ lưu họ tên, email, vị trí ứng tuyển, số năm kinh nghiệm, kỹ năng, ghi chú, giờ hẹn và câu trả lời lời mời của bạn.',
      'Dữ liệu chỉ dùng để tổ chức và đánh giá buổi phỏng vấn. Chỉ phỏng vấn viên của tổ chức đó xem được; chúng tôi không gửi dữ liệu này cho AI.',
      'Dữ liệu tự xóa hẳn sau 30, 90 hoặc 180 ngày kể từ buổi gần nhất, tùy tổ chức chọn; số ngày cụ thể ghi trong email mời.',
      'Muốn xem, sửa hoặc xóa sớm hơn, bạn trả lời email mời. Khi xóa, hồ sơ và mọi buổi của bạn bị xóa hẳn.',
    ],
  },
  {
    id: 'do-tuoi',
    title: 'Độ tuổi',
    items: ['Dịch vụ chỉ dành cho người từ 16 tuổi. Bạn xác nhận điều này khi đăng ký.'],
  },
];
