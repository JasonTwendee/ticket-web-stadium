import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Điều khoản mua vé — Vé Mỹ Đình",
};

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Pháp lý"
      title="Điều khoản mua vé"
      updated="09/12/2026"
      intro="Khi mua vé trên Vé Mỹ Đình, bạn đồng ý với các điều khoản dưới đây. Vui lòng đọc kỹ trước khi thanh toán."
      sections={[
        {
          title: "1. Vé và người sử dụng",
          paragraphs: [
            "Mỗi vé tương ứng với một chỗ ngồi hoặc một suất vào cổng. Vé điện tử có mã QR được gửi tới email đã xác thực.",
            "Mỗi mã QR chỉ được chấp nhận một lần tại cổng. Không chia sẻ mã QR, email vé hoặc liên kết xem vé cho người khác.",
          ],
        },
        {
          title: "2. Giữ chỗ và thanh toán",
          paragraphs: [
            "Ghế được giữ tối đa 10 phút kể từ khi tạo đơn. Hết thời gian giữ chỗ, hệ thống tự động trả ghế.",
            "Giá vé hiển thị là giá cuối cùng. Vé chỉ có hiệu lực sau khi thanh toán thành công.",
          ],
          bullets: [
            "Mỗi email được mua tối đa 4 vé cho một sự kiện.",
            "Một đơn hàng chỉ gồm các vé trong cùng một khu.",
            "Không bán lại vé hoặc sử dụng vé cho mục đích thương mại khi chưa có thỏa thuận.",
          ],
        },
        {
          title: "3. Thay đổi và hủy sự kiện",
          paragraphs: [
            "Nếu sự kiện thay đổi thời gian, địa điểm hoặc bị hủy, ban tổ chức sẽ thông báo qua email và trang sự kiện.",
            "Chính sách hoàn tiền được áp dụng theo từng sự kiện và thông báo của ban tổ chức.",
          ],
        },
        {
          title: "4. Quy định tại sân",
          paragraphs: [
            "Khán giả cần tuân thủ hướng dẫn của nhân viên, quy định an ninh và các biện pháp kiểm soát tại cổng.",
            "Ban tổ chức có quyền từ chối cho vào sân nếu vé không hợp lệ, thông tin không khớp hoặc có hành vi gây ảnh hưởng đến người khác.",
          ],
        },
        {
          title: "5. Liên hệ",
          paragraphs: [
            "Mọi thắc mắc về điều khoản, vui lòng gửi email tới hotro@vemydinh.vn hoặc liên hệ quầy hỗ trợ tại sân.",
          ],
        },
      ]}
    />
  );
}
