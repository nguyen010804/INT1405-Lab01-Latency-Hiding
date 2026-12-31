# Lab 01: Client-Server Form-Validation Split Layout (Latency Hiding)

## A. Thông tin chung

| Mục | Nội dung |
|---|---|
| Trường | Khoa Công nghệ Thông tin 2, Học viện Công nghệ Bưu chính Viễn thông - Phân viện Thành phố Hồ Chí Minh |
| Học phần | INT1405 Hệ thống Phân tán |
| Giảng viên | Lê Hà Thanh |
| Mã sinh viên | N23DCCN041 |
| Họ tên | Trần Cao Nguyên |
| Lớp | D23CQCN01-N |
| Email trường | n23dccn041@student.ptithcm.edu.vn |

## B. Thông tin bài tập

**Bài tập thuộc chương:** Lecture 01 - Overview of Distributed Systems

### Đề bài như đã giao

**Practical Lab: Architecting Latency Hiding** (slide cuối Lecture 01)

The Mission: Design and implement a client-server split layout to intentionally hide WAN latency, sustaining The Illusion of One.

- Task 1: Build a server-side registration form. Observe the round-trip latency penalty upon submitting faulty data.
- Task 2: Ship code to the client (JavaScript) to validate data formatting locally before transmission.
- Task 3: Measure and map the performance delta. Document which of Peter Deutsch's 8 False Assumptions your local validation mitigates.

**Client-Server Form-Validation Split Layout** (bảng "Group 1 - Attendance Labs")

- Core Technical Task: Design a client-server split architecture offloading input validation to the client to hide WAN latency.
- Key Deliverables: Architecture diagram, latency-hiding rationale, client/server interface split.
- Rubric: Architecture & Latency-Hiding Rationale 40%, Client-Server Split & Interface Design 35%, Edge-Case & Security Considerations 25%.

### Đối chiếu yêu cầu với bài làm

| Yêu cầu | Thực hiện ở |
|---|---|
| Task 1: form kiểm tra ở server | `server.js`; trên trang chọn "Chỉ server" |
| Task 2: kiểm tra ở client | `shared/rules.js` tải xuống trình duyệt, `public/app.js` |
| Task 3: đo chênh lệch | `benchmark.js`, nút "Đo 10 lần" trên trang |
| 8 False Assumptions | [`docs/DESIGN_REPORT.pdf`](docs/DESIGN_REPORT.pdf), mục 4 |
| Sơ đồ kiến trúc, phân chia giao diện | Báo cáo, mục 1 và 2 |
| Trường hợp biên và bảo mật | `server.js`, `tests/api.test.js`, báo cáo mục 5 |

### Cài đặt

Cần [Node.js](https://nodejs.org) 18 trở lên. Không có thư viện ngoài nên không cần `npm install`.

### Chạy chương trình

```bash
npm start                                    # mở http://localhost:3000
npm run benchmark                            # đo với RTT 0, 50, 150, 300 ms
node benchmark.js --log logs/trace.txt       # đo và ghi kết quả ra file
```

RTT mặc định là 300 ms, do server giả lập. Đổi RTT trong PowerShell: `$env:WAN_RTT_MS=100; npm start`. Trong bash: `WAN_RTT_MS=100 npm start`.

Thử trên trang:

1. Chọn **Chỉ server**, nhập dữ liệu sai rồi bấm Đăng ký. Nhật ký ghi 1 request, khoảng 300 ms.
2. Chọn **Client trước, server sau**, gửi cùng dữ liệu đó. Lỗi hiện ngay, 0 request.
3. Nhập tên `admin`, điền đúng các ô còn lại rồi gửi. Client cho qua nhưng server trả 409, vì chỉ server biết tên đã có người dùng.

Tài khoản chỉ lưu trong bộ nhớ, tắt server là mất. Trace mẫu: [`logs/sample_trace.txt`](logs/sample_trace.txt).

### Kiểm thử tự động

```bash
npm test
```

5 test: luật dùng chung, trùng tên, nhiều request cùng tên đến cùng lúc, dữ liệu xấu gửi thẳng tới server, file tĩnh.

### Ảnh chụp màn hình chương trình đã chạy

**Chế độ Chỉ server: mỗi lần gửi form là 1 request, chờ trọn một lượt khứ hồi (hơn 300 ms)**

![Chế độ Chỉ server: mỗi lần gửi form là 1 request, chờ trọn một lượt khứ hồi (hơn 300 ms)](screenshots/01-chi-server.png)

**Chế độ Client trước: kiểm tra từng ô dưới 1 ms, chỉ tốn 1 request khi gửi form hợp lệ**

![Chế độ Client trước: kiểm tra từng ô dưới 1 ms, chỉ tốn 1 request khi gửi form hợp lệ](screenshots/02-client-truoc.png)

**Server từ chối tên đã có người dùng**

![Server từ chối tên đã có người dùng](screenshots/03-server-409.png)

**Kết quả npm run benchmark**

![Kết quả npm run benchmark](screenshots/04-benchmark.png)

**Kết quả npm test**

![Kết quả npm test](screenshots/05-test.png)
