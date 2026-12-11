# Nhật ký Công việc (WORKLOG)

- **Sinh viên thực hiện**: `[TODO: Họ và tên]` — **MSSV**: `24110147`
- **Đề tài**: Realtime In-Browser Dashboard via MQTT over WebSocket (Group: Integration & IoT)
- **GVHD**: Huỳnh Xuân Phụng
- **Yêu cầu tối thiểu**: ≥ 8 giờ/tuần, commit Git khớp ngày thực hiện.

---

## Tuần 1 — Nghiên cứu dịch vụ, Thiết kế kiến trúc & Dựng nền tảng (Foundation)

| Ngày | Nội dung công việc | Số giờ | Kết quả / Minh chứng |
| :---: | :--- | :---: | :--- |
| `DD/MM/2026` | Tìm hiểu yêu cầu đề tài, giới hạn AWS Learner Lab (`us-east-1`, `LabRole`, không Cognito), nguyên lý MQTT over WebSocket và Custom Authorizer | 2.5 | Ghi chú phân tích & chọn Tech Stack Node.js |
| `DD/MM/2026` | Thiết kế kiến trúc tổng thể, quy ước MQTT Topic/Payload, ma trận phân quyền Least Privilege, dự toán chi phí; vẽ Block Diagram & Sequence Diagram | 2.5 | `docs/architecture/architecture.md` + ảnh sơ đồ |
| `DD/MM/2026` | Cài đặt AWS CLI v2, xử lý lỗi PowerShell ExecutionPolicy (`npm.ps1`), cấu hình credentials AWS Learner Lab, kiểm tra `LabRole` và IoT ATS Endpoint; khởi tạo Git repo & `.gitignore` | 1.5 | `w1_01`, `w1_02`, commit khởi tạo |
| `DD/MM/2026` | Dựng nền tảng AWS: tạo S3 Static Website Hosting + Bucket Policy + upload `frontend/index.html`, tạo IoT Thing `sensor-01` + X.509 Cert + IoT Policy, gắn tag `Project`/`Owner`, tạo Resource Group | 1.5 | `w1_03`, `w1_04`, `w1_05`, `w1_06` |
| `DD/MM/2026` | Hoàn thiện Báo cáo Tuần 1, đối chiếu bảng khai báo AI, kiểm tra ảnh minh chứng và đẩy commit lên GitHub | 1.0 | `docs/reports/Week1_Report.md` |
| | **Tổng giờ Tuần 1** | **9.0** | **Đạt (≥ 8h)** |

---

## Tuần 2 — Triển khai 4 thành phần cốt lõi & Kiểm thử đơn vị
*(Cập nhật trong Tuần 2)*

## Tuần 3 — Tích hợp End-to-End, Bảo mật, CloudWatch & CloudFormation IaC
*(Cập nhật trong Tuần 3)*

## Tuần 4 — Kiểm thử tổng thể, Tối ưu chi phí, Dọn tài nguyên, Báo cáo & Video Demo
*(Cập nhật trong Tuần 4)*
