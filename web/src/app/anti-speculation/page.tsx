import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Chống đầu cơ & chợ đen vé — Vé Mỹ Đình",
};

export default function AntiSpeculationPage() {
  return (
    <LegalPage
      eyebrow="Minh bạch"
      title="Chống đầu cơ & chợ đen vé"
      updated="09/12/2026"
      intro="Vé Mỹ Đình áp dụng nhiều lớp kiểm soát để hạn chế mua gom, bán lại vé và sử dụng một mã QR cho nhiều người."
      sections={[
        {
          title: "1. Giới hạn mua",
          bullets: [
            "Mỗi email đã xác thực được mua tối đa 4 vé cho một sự kiện, tính cả vé đang giữ và đã mua.",
            "Mỗi đơn chỉ gồm các vé trong cùng một khu.",
            "Hàng chờ ảo và OTP email giúp giảm truy cập tự động, mua gom bằng script.",
            "Các thao tác gửi OTP, tạo đơn và mở lại vé đều có giới hạn tần suất.",
          ],
        },
        {
          title: "2. Vé điện tử dùng một lần",
          bullets: [
            "Mỗi vé có mã QR riêng, gắn với một chỗ và một sự kiện.",
            "Mã QR chỉ được chấp nhận một lần tại cổng.",
            "Khi quét lại, hệ thống hiển thị thời điểm và cổng của lần quét đầu.",
            "Vé không có chức năng chuyển nhượng hoặc bán lại trên hệ thống.",
          ],
        },
        {
          title: "3. Phát hiện chia sẻ vé",
          paragraphs: [
            "Trang doanh số của ban tổ chức hiển thị số lượt quét trùng. Khi con số này tăng, hệ thống đưa cảnh báo để kiểm tra camera, cổng và vé liên quan.",
            "Nhân viên soát vé thấy ngay lần quét đầu tiên, bao gồm thời gian và cổng, giúp xử lý tại chỗ.",
          ],
        },
        {
          title: "4. Xử lý vi phạm",
          paragraphs: [
            "Ban tổ chức có quyền từ chối cho vào sân, thu hồi vé hoặc chuyển thông tin cho cơ quan chức năng nếu phát hiện mua gom, bán lại vé hoặc giả mạo mã QR.",
            "Các trường hợp nghi vấn có thể được yêu cầu xác minh thông tin mua vé tại cổng.",
          ],
        },
        {
          title: "5. Báo cáo vé bán lại",
          paragraphs: [
            "Nếu bạn thấy vé được bán lại bên ngoài hệ thống, gửi thông tin tới hotro@vemydinh.vn kèm ảnh chụp, tài khoản bán và mã QR nếu có.",
          ],
        },
      ]}
    />
  );
}
