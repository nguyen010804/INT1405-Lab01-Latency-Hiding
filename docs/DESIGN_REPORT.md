# Báo cáo thiết kế Lab 01: Tách kiểm tra dữ liệu để che độ trễ WAN

**Học phần:** INT1405 Hệ thống Phân tán. **Chương:** Lecture 01. **Sinh viên:** Trần Cao Nguyên, N23DCCN041, D23CQCN01-N. **Giảng viên:** Lê Hà Thanh.

## 1. Kiến trúc

```
TRÌNH DUYỆT                          WAN            SERVER
+-----------------------------+                +------------------------------+
| public/app.js               |                | server.js                    |
|  1. kiểm tra định dạng      |  POST JSON     |  3. kiểm tra LẠI định dạng   |
|     lỗi -> báo ngay, dừng   | -------------> |  4. luật nghiệp vụ: trùng tên|
|  2. hợp lệ -> mới gửi       | <------------- |  5. băm mật khẩu, lưu        |
+-----------------------------+   1 RTT        +------------------------------+
            ^                                                ^
            +--------------- shared/rules.js ----------------+
```

Hai phía dùng chung một file luật `shared/rules.js`: trình duyệt tải về, server `require()`. Nhờ vậy luật định dạng không thể lệch nhau.

## 2. Phân chia giao diện client - server

| Việc | Client | Server | Lý do |
|---|---|---|---|
| Định dạng tên, email, mật khẩu | Có, để phản hồi nhanh | Có, để quyết định | Chỉ cần dữ liệu trong form |
| Tên đã có người dùng | Hỏi trước, không chặn | Quyết định | Cần dữ liệu chung, có thể đổi bất cứ lúc nào |
| Băm và lưu mật khẩu | Không | Có | Bí mật và dữ liệu lâu dài |

| API | Kết quả |
|---|---|
| `POST /api/register` | 201; 400 sai dữ liệu hoặc JSON hỏng; 409 trùng tên; 413 quá lớn; 415 sai kiểu nội dung |
| `GET /api/username?name=` | 200 `{available}`, chỉ là gợi ý |

## 3. Vì sao cách này che được độ trễ

RTT bị chặn dưới bởi tốc độ ánh sáng, không tối ưu được. Cách duy nhất là bớt số lần phải chờ. Kết quả đo bằng `benchmark.js`, một người dùng gửi form 3 lần (2 lần sai, 1 lần đúng):

| RTT mô phỏng | Cách kiểm tra | Request | Chờ một lần báo lỗi | Tổng thời gian chờ |
|---|---|---|---|---|
| 50 ms | Chỉ server | 3 | 51 ms | 179 ms |
| 50 ms | Client rồi server | 1 | dưới 0,1 ms | 77 ms |
| 300 ms | Chỉ server | 3 | 302 ms | 931 ms |
| 300 ms | Client rồi server | 1 | dưới 0,1 ms | 328 ms |

Lần gửi đúng vẫn tốn một RTT. Phần tiết kiệm bằng số lần nhập sai nhân với RTT, nên mạng càng xa thì lợi càng nhiều. Tổng thời gian ở trên còn gồm khoảng 25 ms băm mật khẩu.

Việc hỏi trùng tên được gửi bất đồng bộ khi rời ô nhập. Người dùng điền tiếp trong lúc chờ, nên RTT cũng được che đi.

## 4. Các giả định sai của Peter Deutsch

| Giả định sai | Kiểm tra ở client giúp gì |
|---|---|
| Latency is zero | **Giảm trực tiếp**: báo lỗi không cần khứ hồi |
| Transport cost is zero | **Giảm**: bỏ 2 trong 3 request |
| Bandwidth is infinite | **Giảm**: dữ liệu sai không được gửi đi |
| The network is reliable | **Giảm một phần**: mất mạng vẫn báo được lỗi định dạng, form giữ nguyên để thử lại |
| The network is secure | **Không giúp**, còn thêm rủi ro nếu tin client; phải kiểm tra lại ở server |
| Topology does not change, one administrator, homogeneous network | Không liên quan |

## 5. Trường hợp biên và bảo mật

- **Bỏ qua JavaScript.** Ai cũng có thể gửi request bằng curl. `benchmark.js` gửi thẳng 5 loại dữ liệu xấu và server chặn cả 5.
- **Tranh chấp tên.** Hai request cùng tên đến cùng lúc: server giữ chỗ trước khi chờ băm mật khẩu, nên chỉ một request thành công.
- **Kết quả đến muộn.** Người dùng đã gõ tên khác thì kết quả tra tên cũ bị bỏ.
- **XSS.** Trang chỉ dùng `textContent` và có Content-Security-Policy.
- **Dữ liệu lớn hoặc sai kiểu.** Giới hạn 10 KB, mọi trường phải là chuỗi.

## 6. Hạn chế

WAN được mô phỏng bằng độ trễ cố định, không có mất gói hay dao động. Tài khoản chỉ lưu trong RAM. Triển khai thật cần HTTPS và giới hạn tần suất, vì API tra tên cho phép dò tên người dùng.
