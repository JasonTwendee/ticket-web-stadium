import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Chính sách hoàn vé — Vé Mỹ Đình",
};

export default function RefundPolicyPage() {
  return (
    <LegalPage
      eyebrow="Pháp lý"
      title="Chính sách hoàn vé"
      updated="09/12/2026"
      intro="Chính sách hoàn vé phụ thuộc vào từng sự kiện và thông báo của ban tổ chức. Các nguyên tắc chung được nêu dưới đây."
      sections={[
        {
          title: "1. Trường hợp được hoàn tiền",
          bullets: [
            "Sự kiện bị hủy hoặc dời lịch mà bạn không thể tham dự theo lịch mới.",
            "Ban tổ chức thông báo hoàn vé cho một hạng vé cụ thể.",
            "Đơn đã thanh toán nhưng hệ thống không cấp được vé do lỗi vận hành.",
          ],
        },
        {
          title: "2. Trường hợp không hoàn tiền",
          bullets: [
            "Bạn thay đổi kế hoạch cá nhân sau khi đã thanh toán.",
            "Bạn nhập sai thông tin nhưng không liên hệ trước giờ diễn.",
            "Vé đã được sử dụng để vào cổng.",
            "Sự kiện vẫn diễn ra đúng thông báo và bạn không đến được.",
          ],
        },
        {
          title: "3. Cách gửi yêu cầu",
          paragraphs: [
            "Gửi email tới hotro@vemydinh.vn với tiêu đề “Yêu cầu hoàn vé”, kèm mã đơn hàng, email mua vé và lý do.",
            "Thời gian xử lý dự kiến từ 3 đến 7 ngày làm việc sau khi ban tổ chức xác nhận.",
          ],
        },
        {
          title: "4. Phương thức hoàn tiền",
          paragraphs: [
            "Tiền được hoàn qua phương thức thanh toán ban đầu khi có thể. Các khoản phí trung gian (nếu có) sẽ được thông báo trước khi xử lý.",
          ],
        },
      ]}
    />
  );
}
