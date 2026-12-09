import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Chính sách bảo mật — Vé Mỹ Đình",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Pháp lý"
      title="Chính sách bảo mật"
      updated="09/12/2026"
      intro="Vé Mỹ Đình chỉ thu thập thông tin cần thiết để xử lý đơn vé và liên hệ khi có thay đổi về sự kiện."
      sections={[
        {
          title: "1. Thông tin chúng tôi thu thập",
          bullets: [
            "Email dùng để xác thực và gửi vé điện tử.",
            "Số điện thoại dùng để liên hệ về đơn vé khi cần thiết.",
            "Thông tin đơn hàng: sự kiện, khu vé, ghế, thời gian giữ chỗ và trạng thái thanh toán.",
            "Nhật ký kỹ thuật tối thiểu để kiểm tra lỗi, bảo mật và chống bán trùng.",
          ],
        },
        {
          title: "2. Mục đích sử dụng",
          paragraphs: [
            "Thông tin được dùng để xác thực người mua, giữ chỗ, gửi vé, soát vé tại cổng và hỗ trợ khi phát sinh vấn đề.",
            "Chúng tôi không bán hoặc cho thuê dữ liệu cá nhân cho bên thứ ba.",
          ],
        },
        {
          title: "3. Lưu trữ và bảo mật",
          paragraphs: [
            "Dữ liệu đơn hàng được lưu trong hệ thống nội bộ với quyền truy cập giới hạn cho nhân viên vận hành.",
            "Mã OTP, token đăng nhập và mã QR không được ghi vào log. Email và số điện thoại được che khi cần hiển thị trong log.",
          ],
        },
        {
          title: "4. Quyền của bạn",
          paragraphs: [
            "Bạn có thể yêu cầu kiểm tra, cập nhật hoặc xóa thông tin cá nhân bằng cách gửi email tới hotro@vemydinh.vn.",
            "Một số dữ liệu giao dịch có thể cần được giữ lại để đối soát thanh toán và tuân thủ quy định.",
          ],
        },
        {
          title: "5. Cookie và dịch vụ bên ngoài",
          paragraphs: [
            "Trang bán vé có thể dùng cookie kỹ thuật cho phiên đăng nhập và giữ chỗ. Chúng tôi không dùng cookie quảng cáo của bên thứ ba trong bản demo này.",
          ],
        },
      ]}
    />
  );
}
