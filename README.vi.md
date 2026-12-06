# AiKu_PCSuite

![Nền tảng](https://img.shields.io/badge/Windows-10%20%2F%2011-0078D6?logo=windows&logoColor=white)
![PC Suite](https://img.shields.io/badge/PC%20Suite-7.0.6-415FFF)
![VClaw](https://img.shields.io/badge/VClaw-1.5.7-415FFF)
![Ngôn ngữ](https://img.shields.io/badge/Ng%C3%B4n%20ng%E1%BB%AF-English%20%7C%20Ti%E1%BA%BFng%20Vi%E1%BB%87t-2EA44F)
[![Giấy phép: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **[Read in English (README.md)](README.md)**

Bản dịch tiếng Anh và tiếng Việt cho **vivo PC Suite (vivo办公套件) dành cho điện thoại chạy ROM Trung Quốc**. Khi dùng điện thoại vivo hoặc iQOO bản nội địa, bạn bắt buộc phải dùng PC Suite bản Trung Quốc — và bản này chỉ hỗ trợ duy nhất tiếng Trung. **AiKu_PCSuite** dịch giao diện trực tiếp từ tiếng Trung gốc mà không làm ảnh hưởng đến khả năng kết nối điện thoại.

- **Giữ nguyên kết nối ROM nội địa.** Dịch thẳng từ tiếng Trung gốc của vivo (không dịch bắc cầu qua tiếng Anh) và không can thiệp vào phần ghép nối thiết bị.
- **Không cần cài thêm phần mềm.** Chạy trực tiếp ngay sau khi tải về — máy không cần cài Node.js hay Python.
- **Tự động sao lưu & khôi phục 1 lần nhấp.** Các tệp gốc được lưu riêng theo từng phiên bản, muốn trả về tiếng Trung gốc lúc nào cũng được.
- **Tự thích ứng qua các bản cập nhật nhỏ.** Bản vá dò tìm vị trí cần sửa dựa theo đoạn văn bản xung quanh thay vì vị trí cố định.

## Các phần được dịch

| Thành phần | Tiếng Anh | Tiếng Việt |
|---|---|---|
| PC Suite: Trang chủ, trang thiết bị, Quản lý tệp, Ghi chú, Lịch, Album, Ghi âm, Cài đặt, Công cụ, Trợ lý ảo BlueLM | Có | Có |
| Cửa sổ đám mây: Danh bạ, Trình duyệt, Chặn cuộc gọi và tin nhắn rác, Ổ đĩa đám mây, Tìm thiết bị | Có (nội dung web đã ghi nhận) | Có (nội dung web đã ghi nhận) |
| Điều khiển máy tính từ xa (Remote PC) | Có | Có |
| Trợ lý AI VClaw: Trò chuyện, Kỹ năng, Tác vụ hẹn giờ, Tệp, Cài đặt | Có | Có |
| Phản chiếu điện thoại và Chế độ PC | Có (mở khóa bản có sẵn) | Có (mở khóa bản có sẵn) |

- **Nội dung web đã ghi nhận (Cửa sổ đám mây):** Các cửa sổ này tải trang web trực tuyến từ máy chủ vivo. AiKu_PCSuite dịch các câu giao diện đã thu thập sẵn; nếu sau này vivo bổ sung câu chữ mới lên web, phần mới đó tạm thời vẫn hiện tiếng Trung cho đến khi từ điển được cập nhật.
- **Mở khóa bản có sẵn (Phản chiếu điện thoại & Chế độ PC):** vivo đã tích hợp sẵn tiếng Anh và tiếng Việt trong bộ cài Trung Quốc, nhưng khóa cứng khởi động bằng tiếng Trung. AiKu_PCSuite chỉ chuyển lại ngôn ngữ mặc định lúc mở.

## Bắt đầu nhanh

Yêu cầu **Windows 10 hoặc 11**.

### Trước khi bắt đầu: cài PC Suite và đăng nhập

AiKu_PCSuite chỉ dịch PC Suite đã có sẵn trên máy, nên cần chuẩn bị trước:

1. **Tải PC Suite** từ trang chính thức của vivo, [pc.vivo.com](https://pc.vivo.com/), bằng nút **下载Windows版** (Tải bản Windows). Cài vào thư mục mặc định (`C:\Program Files (x86)\pcsuite`). Thư mục khác sẽ được tự tìm thấy, hoặc chỉ định bằng `-InstallDir`.
2. **Mở PC Suite và đăng nhập** bằng đúng tài khoản vivo đang dùng trên điện thoại. Lúc này màn hình đăng nhập vẫn là tiếng Trung.
3. **Kết nối điện thoại một lần** và kiểm tra xem có hoạt động không, để nếu sau này có lỗi thì biết không phải do bản dịch.
4. Nếu dùng **VClaw**, hãy cài và mở nó một lần ngay bây giờ. Script chỉ dịch những gì đã cài; phần cài thêm sau sẽ vẫn là tiếng Trung cho tới khi chạy lại script.

Sau đó, tải kho lưu trữ này về (**Code → Download ZIP** rồi giải nén) hoặc clone bằng `git clone`. Sau đó chọn một trong hai cách dưới đây:

### 1. Chạy bằng tệp `.cmd` (nhanh nhất)

Nhấp đúp tệp **`Translate-PCSuite.cmd`** rồi bấm phím chọn: `[1]` Tiếng Việt, `[2]` English, `[3]` Khôi phục bản gốc, hoặc `[Q]` Thoát. Muốn chạy thẳng không qua menu, hãy dùng các lối tắt trong thư mục **`script\`**:

| Tệp | Chức năng |
|---|---|
| `Translate-PCSuite.cmd` | Mở menu chọn ngôn ngữ hoặc khôi phục tiếng Trung |
| `script\1. English.cmd` | Chuyển toàn bộ giao diện sang tiếng Anh |
| `script\2. Tiếng Việt.cmd` | Chuyển toàn bộ giao diện sang tiếng Việt |
| `script\3. Restore original (Chinese).cmd` | Trả toàn bộ phần mềm về tiếng Trung gốc |

> **Lưu ý:** Ở lần đầu chạy các tệp `.cmd` tải từ GitHub, Windows SmartScreen có thể hiện cảnh báo bảo vệ — hãy chọn **More info → Run anyway** (Thông tin thêm → Vẫn chạy) để tiếp tục.

### 2. Chạy bằng PowerShell (tùy chỉnh nâng cao)

Do Windows mặc định chặn các script chưa ký số, hãy chạy `Translate-PCSuite.ps1` kèm `-ExecutionPolicy Bypass` (nếu tải về dưới dạng tệp ZIP, hãy chạy `Get-ChildItem -Recurse -Include *.ps1,*.cmd | Unblock-File` để bỏ chặn tất cả script trước):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Translate-PCSuite.ps1 -Language vi_VN
```

Các tùy chọn PowerShell:

```powershell
.\Translate-PCSuite.ps1                            # mở menu chọn ngôn ngữ / khôi phục
.\Translate-PCSuite.ps1 -Language vi_VN            # cài thẳng tiếng Việt, bỏ qua menu
.\Translate-PCSuite.ps1 -Language en_US            # cài tiếng Anh (hoặc ngôn ngữ trong patches\)
.\Translate-PCSuite.ps1 -Restore                   # khôi phục lại tệp tiếng Trung gốc
.\Translate-PCSuite.ps1 -BuildOnly                 # chỉ build vào build\<lang>\ (không cần admin)
.\Translate-PCSuite.ps1 -InstallDir "D:\pcsuite"   # chỉ định thư mục cài PC Suite khác
.\Translate-PCSuite.ps1 -BackupDir "D:\backup"     # lưu bản sao lưu sang thư mục khác
```

### Lưu ý khi chạy

- Khi cài bản dịch hoặc khôi phục bản gốc, chọn **Yes** khi Windows hỏi quyền quản trị (UAC): các cửa sổ PC Suite, Remote PC, VClaw, Phản chiếu điện thoại và Chế độ PC sẽ tự đóng để cập nhật bản vá, sau đó PC Suite tự mở lại (`-BuildOnly` bỏ qua UAC và không đụng tới ứng dụng đang chạy).
- Thông tin tiến trình chỉ hiển thị trên cửa sổ dòng lệnh và không xuất ra tệp log. Mỗi thành phần báo kết quả trên một dòng, ví dụ `PC Suite ...... <N> changes applied, 0 not found`. Nếu phát sinh lỗi, hãy sao chép lại nội dung trên cửa sổ trước khi đóng.
- Nếu vivo cập nhật bản mới làm giao diện quay về tiếng Trung, bạn chỉ cần chạy lại đúng lối tắt hoặc câu lệnh vừa dùng. Bản sao lưu gốc nằm trong `backup\v<phiên bản>\`, và mọi lần dựng bản vá đều bắt đầu từ bộ tệp gốc này.

## Ảnh chụp màn hình

Cột trái là giao diện tiếng Trung gốc, cột phải là bản sau khi Việt hóa (xem ảnh bản tiếng Anh tại [README.md](README.md)). Toàn bộ ảnh được chụp trên cùng một máy cài PC Suite 7.0.6 / VClaw 1.5.7 khi đang kết nối điện thoại. Mã thiết bị Remote PC, ảnh thu nhỏ riêng tư và màn hình điện thoại khi phản chiếu đều đã được làm mờ. Nhấp vào ảnh để xem cỡ lớn, hoặc mở trực tiếp thư mục [`img/`](img).

<p align="center">
  <img src="img/zh_CN/PC_Suite_Home_zh_CN.jpeg" width="49%" alt="Gốc (tiếng Trung)">
  <img src="img/vi_VN/PC_Suite_Home_vi_VN.jpeg" width="49%" alt="Tiếng Việt">
  <br><sub>Trang chủ: tiếng Trung gốc và tiếng Việt</sub>
</p>

<details open>
<summary><b>PC Suite</b> (12)</summary>

| Màn hình | Gốc (tiếng Trung) | Tiếng Việt |
|---|---|---|
| Trang chủ | <a href="img/zh_CN/PC_Suite_Home_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Home_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_Home_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Home_vi_VN.jpeg" width="400"></a> |
| Quản lý tệp | <a href="img/zh_CN/PC_Suite_File_Manager_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_File_Manager_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_File_Manager_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_File_Manager_vi_VN.jpeg" width="400"></a> |
| Ghi chú | <a href="img/zh_CN/PC_Suite_Notes_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Notes_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_Notes_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Notes_vi_VN.jpeg" width="400"></a> |
| Lịch | <a href="img/zh_CN/PC_Suite_Calendar_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Calendar_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_Calendar_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Calendar_vi_VN.jpeg" width="400"></a> |
| Sự kiện mới | <a href="img/zh_CN/PC_Suite_Calendar_New_Event_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Calendar_New_Event_zh_CN.jpeg" width="250"></a> | <a href="img/vi_VN/PC_Suite_Calendar_New_Event_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Calendar_New_Event_vi_VN.jpeg" width="250"></a> |
| Việc cần làm mới | <a href="img/zh_CN/PC_Suite_Calendar_New_Todo_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Calendar_New_Todo_zh_CN.jpeg" width="250"></a> | <a href="img/vi_VN/PC_Suite_Calendar_New_Todo_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Calendar_New_Todo_vi_VN.jpeg" width="250"></a> |
| Album | <a href="img/zh_CN/PC_Suite_Album_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Album_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_Album_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Album_vi_VN.jpeg" width="400"></a> |
| Ghi âm | <a href="img/zh_CN/PC_Suite_Recorder_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Recorder_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_Recorder_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Recorder_vi_VN.jpeg" width="400"></a> |
| Cài đặt: kết nối thiết bị | <a href="img/zh_CN/PC_Suite_Setting_Device_Connection_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Setting_Device_Connection_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_Setting_Device_Connection_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Setting_Device_Connection_vi_VN.jpeg" width="400"></a> |
| Cài đặt: phiên bản | <a href="img/zh_CN/PC_Suite_Setting_Version_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Setting_Version_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_Setting_Version_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Setting_Version_vi_VN.jpeg" width="400"></a> |
| Trợ lý ảo BlueLM | <a href="img/zh_CN/PC_Suite_BlueLM_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_BlueLM_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_BlueLM_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_BlueLM_vi_VN.jpeg" width="400"></a> |
| Trợ lý ảo BlueLM: trò chuyện | <a href="img/zh_CN/PC_Suite_BlueLM_Chat_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_BlueLM_Chat_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_BlueLM_Chat_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_BlueLM_Chat_vi_VN.jpeg" width="400"></a> |

</details>

<details>
<summary><b>Cửa sổ đám mây</b> (5)</summary>

| Màn hình | Gốc (tiếng Trung) | Tiếng Việt |
|---|---|---|
| Danh bạ | <a href="img/zh_CN/PC_Suite_Contacts_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Contacts_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_Contacts_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Contacts_vi_VN.jpeg" width="400"></a> |
| Trình duyệt | <a href="img/zh_CN/PC_Suite_Browser_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Browser_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_Browser_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Browser_vi_VN.jpeg" width="400"></a> |
| Chặn cuộc gọi và tin nhắn rác | <a href="img/zh_CN/PC_Suite_Spam_Blocking_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Spam_Blocking_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_Spam_Blocking_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Spam_Blocking_vi_VN.jpeg" width="400"></a> |
| Ổ đĩa đám mây | <a href="img/zh_CN/PC_Suite_Cloud_Drive_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Cloud_Drive_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_Cloud_Drive_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Cloud_Drive_vi_VN.jpeg" width="400"></a> |
| Tìm thiết bị | <a href="img/zh_CN/PC_Suite_Find_Device_zh_CN.jpeg"><img src="img/zh_CN/PC_Suite_Find_Device_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/PC_Suite_Find_Device_vi_VN.jpeg"><img src="img/vi_VN/PC_Suite_Find_Device_vi_VN.jpeg" width="400"></a> |

</details>

<details>
<summary><b>Phản chiếu điện thoại và Điều khiển máy tính từ xa</b> (4)</summary>

| Màn hình | Gốc (tiếng Trung) | Tiếng Việt |
|---|---|---|
| Phản chiếu: cửa sổ và menu | <a href="img/zh_CN/Phone_Mirroring_Window_zh_CN.jpeg"><img src="img/zh_CN/Phone_Mirroring_Window_zh_CN.jpeg" width="250"></a> | <a href="img/vi_VN/Phone_Mirroring_Window_vi_VN.jpeg"><img src="img/vi_VN/Phone_Mirroring_Window_vi_VN.jpeg" width="250"></a> |
| Phản chiếu: menu | <a href="img/zh_CN/Phone_Mirroring_Menu_zh_CN.jpeg"><img src="img/zh_CN/Phone_Mirroring_Menu_zh_CN.jpeg" width="300"></a> | <a href="img/vi_VN/Phone_Mirroring_Menu_vi_VN.jpeg"><img src="img/vi_VN/Phone_Mirroring_Menu_vi_VN.jpeg" width="300"></a> |
| Điều khiển máy tính từ xa | <a href="img/zh_CN/Remote_PC_Home_zh_CN.jpeg"><img src="img/zh_CN/Remote_PC_Home_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/Remote_PC_Home_vi_VN.jpeg"><img src="img/vi_VN/Remote_PC_Home_vi_VN.jpeg" width="400"></a> |
| Điều khiển máy tính từ xa: cài đặt | <a href="img/zh_CN/Remote_PC_Setting_zh_CN.jpeg"><img src="img/zh_CN/Remote_PC_Setting_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/Remote_PC_Setting_vi_VN.jpeg"><img src="img/vi_VN/Remote_PC_Setting_vi_VN.jpeg" width="400"></a> |

</details>

<details>
<summary><b>VClaw</b> (6)</summary>

| Màn hình | Gốc (tiếng Trung) | Tiếng Việt |
|---|---|---|
| Trò chuyện | <a href="img/zh_CN/V_Claw_Chat_zh_CN.jpeg"><img src="img/zh_CN/V_Claw_Chat_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/V_Claw_Chat_vi_VN.jpeg"><img src="img/vi_VN/V_Claw_Chat_vi_VN.jpeg" width="400"></a> |
| Kỹ năng | <a href="img/zh_CN/V_Claw_Skills_zh_CN.jpeg"><img src="img/zh_CN/V_Claw_Skills_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/V_Claw_Skills_vi_VN.jpeg"><img src="img/vi_VN/V_Claw_Skills_vi_VN.jpeg" width="400"></a> |
| Tác vụ hẹn giờ | <a href="img/zh_CN/V_Claw_Scheduled_Tasks_zh_CN.jpeg"><img src="img/zh_CN/V_Claw_Scheduled_Tasks_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/V_Claw_Scheduled_Tasks_vi_VN.jpeg"><img src="img/vi_VN/V_Claw_Scheduled_Tasks_vi_VN.jpeg" width="400"></a> |
| Tạo tác vụ hẹn giờ | <a href="img/zh_CN/V_Claw_Scheduled_Tasks_New_zh_CN.jpeg"><img src="img/zh_CN/V_Claw_Scheduled_Tasks_New_zh_CN.jpeg" width="300"></a> | <a href="img/vi_VN/V_Claw_Scheduled_Tasks_New_vi_VN.jpeg"><img src="img/vi_VN/V_Claw_Scheduled_Tasks_New_vi_VN.jpeg" width="300"></a> |
| Tệp | <a href="img/zh_CN/V_Claw_Files_zh_CN.jpeg"><img src="img/zh_CN/V_Claw_Files_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/V_Claw_Files_vi_VN.jpeg"><img src="img/vi_VN/V_Claw_Files_vi_VN.jpeg" width="400"></a> |
| Cài đặt | <a href="img/zh_CN/V_Claw_Setting_zh_CN.jpeg"><img src="img/zh_CN/V_Claw_Setting_zh_CN.jpeg" width="400"></a> | <a href="img/vi_VN/V_Claw_Setting_vi_VN.jpeg"><img src="img/vi_VN/V_Claw_Setting_vi_VN.jpeg" width="400"></a> |

</details>

### Những chỗ vẫn giữ nguyên tiếng Trung

- **Nội dung tải từ máy chủ vivo:** Lời chào, gợi ý của trợ lý BlueLM, câu trả lời từ AI, thông báo hệ thống và trang tài khoản vivo.
- **Dữ liệu riêng của bạn:** Tên thư mục trong điện thoại, tên danh bạ và tên các tệp cá nhân.
- **Tên mặc định và chữ trong ảnh:** Biệt danh mặc định `未设置昵称` cùng các chữ được vẽ cố định lên hình ảnh.
- **Câu chữ chưa có bản dịch:** Phần nào chưa có trong từ điển sẽ giữ nguyên tiếng Trung gốc chứ không chèn tiếng Anh thay thế.

## Những phần AiKu_PCSuite không chỉnh sửa

Can thiệp vào những thành phần này có thể làm hỏng tính năng hoặc đứt kết nối với máy chủ vivo, nên dự án giữ nguyên hoàn toàn:

- Nội dung lấy trực tiếp từ máy chủ vivo (trừ những câu giao diện đã biết trong các cửa sổ đám mây)
- Dữ liệu cá nhân, tên thư mục trên điện thoại và các hình ảnh có chữ tiếng Trung
- Prompt AI chạy ngầm, khóa đối chiếu nội bộ, dữ liệu log/telemetry và bảng tra cứu lịch âm
- Các tiến trình phụ chỉ ghi log, cùng gói dữ liệu AI tích hợp sẵn trong VClaw

## Khắc phục sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| PC Suite không tự mở lại sau khi vá | Mở Task Manager, tắt hết các tiến trình `pcsuite.exe` còn chạy ngầm rồi tự mở lại ứng dụng. |
| Hiện `"Finished with errors - see the messages above"` | Kiểm tra dòng `ERROR:` ngay phía trên để xem nguyên nhân cụ thể. |
| Báo `"No backup for version …"` khi khôi phục | Phiên bản đang cài chưa từng được sao lưu. Hãy cài lại PC Suite từ [pc.vivo.com](https://pc.vivo.com/) để lấy lại bộ tệp gốc. |
| Báo `"The installed files are already translated but there is no original backup …"` | Cài lại PC Suite từ [pc.vivo.com](https://pc.vivo.com/) để khôi phục tệp gốc, sau đó chạy lại script. |
| Phản chiếu điện thoại hoặc Chế độ PC báo `"language default not found"` | Phiên bản mới này chưa nằm trong danh sách AiKu_PCSuite nhận diện; app sẽ giữ tiếng Trung hoặc tự chuyển sang tiếng Anh. Hãy mở issue kèm nội dung cửa sổ dòng lệnh. |
| Giao diện vẫn còn sót tiếng Trung | Kiểm tra cửa sổ dòng lệnh xem có mục nào báo `not found` lớn hơn `0`, `files missing` hoặc `left untranslated` không, rồi mở issue kèm ảnh chụp và dòng thông báo đó. |

## Cấu trúc dự án

```text
AiKu_PCSuite/
├── Translate-PCSuite.cmd         # mở menu tương tác
├── Translate-PCSuite.ps1         # dựng, cài đặt và khôi phục bản vá
├── script/                       # lối tắt chạy nhanh một chạm
│   ├── 1. English.cmd
│   ├── 2. Tiếng Việt.cmd
│   └── 3. Restore original (Chinese).cmd
├── patches/
│   ├── zh_CN/                    # bản chính tiếng Trung làm thủ công (đánh dấu chữ giao diện, giữ nguyên tiếng Trung, không cài)
│   │   └── *.patch.json          # app, vclaw, vivoControl
│   └── <locale>/                 # bản vá hoàn chỉnh cho từng ngôn ngữ (en_US, vi_VN, ...)
│       ├── *.patch.json
│       └── language.json
├── translations/
│   ├── <locale>/                 # từ điển & cấu hình theo từng ngôn ngữ (en_US, vi_VN, ...)
│   │   ├── strings.json          # tiếng Trung gốc -> ngôn ngữ đích
│   │   └── language.json
│   └── zh_CN/
│       └── strings.json          # bảng đối chiếu tất cả ngôn ngữ cạnh nhau (tự sinh, chỉ dùng tham khảo)
├── tools/                        # bộ công cụ dựng, vá và kiểm tra (make-lang, edit-master, scan-cjk, scan-cloud, audit-vi, ...)
├── tests/                        # bộ kiểm thử đơn vị và end-to-end (run.js, *.test.js)
├── img/                          # ảnh chụp màn hình cho README (<màn hình>_<ngôn ngữ>.jpeg)
│   ├── zh_CN/
│   ├── en_US/
│   └── vi_VN/
├── build/                        # tệp build đầu ra
├── backup/                       # tệp gốc của vivo, script và test cần thư mục này
├── README.md                     # tài liệu tiếng Anh
├── README.vi.md                  # tài liệu tiếng Việt
├── AGENTS.md                     # hướng dẫn kỹ thuật cho người bảo trì
├── CLAUDE.md                     # tóm tắt quy tắc và quy trình cho trợ lý AI
└── LICENSE                       # giấy phép MIT
```

## Kiểm thử

Toàn bộ bài kiểm thử chạy trực tiếp trên nền tảng Electron sẵn có của PC Suite (`ELECTRON_RUN_AS_NODE=1`). Từ thư mục gốc dự án:

```powershell
$env:ELECTRON_RUN_AS_NODE = 1
& "C:\Program Files (x86)\pcsuite\pcsuite.exe" tools/make-lang.js en_US   # chạy một lần để chuẩn bị build/zh_CN cho test E2E
& "C:\Program Files (x86)\pcsuite\pcsuite.exe" tests/run.js                # kiểm thử đơn vị (62 bài test, chạy nhanh)
& "C:\Program Files (x86)\pcsuite\pcsuite.exe" tests/run.js --e2e          # menu + build đầy đủ tiếng Anh và tiếng Việt (13 bài test)
& "C:\Program Files (x86)\pcsuite\pcsuite.exe" tests/run.js --e2e-regen    # dựng lại toàn bộ bản vá và đối chiếu (7 bài test)
& "C:\Program Files (x86)\pcsuite\pcsuite.exe" tests/run.js --all          # chạy toàn bộ (82 bài test)
```

Nhóm test end-to-end cần bộ tệp gốc của vivo trong `backup\v<phiên bản>\` (tự tạo ở lần chạy script đầu tiên, kể cả khi dùng `-BuildOnly`) và bản tiếng Trung đánh dấu trong `build\zh_CN\` (tạo bởi `tools/make-lang.js`). Nếu chưa có thư mục sao lưu, bộ kiểm thử chỉ chạy phần test đơn vị (`62/62` đạt trên PC Suite 7.0.6).

## Cơ chế hoạt động

Việc đổi cờ bản quốc tế (`IS_EXPORT` / `build-config.json`) sẽ làm hỏng khả năng ghép nối với điện thoại ROM Trung Quốc, nên phần này luôn được giữ nguyên. Thay vào đó, `patches/zh_CN` giữ lại văn bản tiếng Trung của vivo nhưng gắn thẻ đánh dấu ẩn vào mọi chuỗi hiển thị trên giao diện, đồng thời thực hiện các chỉnh sửa mã nguồn dùng chung cho mọi ngôn ngữ — bỏ các đoạn kiểm tra ép buộc `zh_CN`, tinh chỉnh bố cục và chèn bộ dịch cho các cửa sổ đám mây.

Toàn bộ công cụ dựng bản vá chạy bằng nhân Electron đi kèm sẵn của PC Suite, nên máy người dùng không cần cài thêm Node.js hay Python. Đối với các gói lưu trữ Electron (`app.asar`, `vivoControl_app.asar`, `VClaw_app.asar`), từng ngôn ngữ được dựng từ bản đánh dấu đó qua một từ điển duy nhất lấy tiếng Trung gốc làm khóa (`translations/<locale>/strings.json`), rồi xuất thành bản vá so với tệp gốc của vivo. Đối với Phản chiếu điện thoại (`vivoScreen.exe`) và Chế độ PC (`PCMode.exe`), `Translate-PCSuite.ps1` sửa trực tiếp chuỗi mặc định 5 byte `"zh-CN"` sang mã bản dịch Qt tích hợp sẵn của ngôn ngữ đích (hoặc quay về `"en-US"` nếu không có sẵn).

Mỗi mảnh vá trong tệp `.patch.json` lưu kèm vị trí gốc cùng 60 ký tự ngữ cảnh ở hai đầu. Khi vivo phát hành bản cập nhật mới, trình vá sẽ tự dò lại đoạn ngữ cảnh đó; vị trí nào không khớp chắc chắn sẽ được bỏ qua, và bất kỳ tệp JavaScript nào phát sinh lỗi cú pháp sau khi sửa đều tự động hoàn nguyên về bản gốc để ứng dụng luôn khởi động bình thường.

## Đóng góp

Để thêm một ngôn ngữ hoặc cập nhật ngôn ngữ có sẵn:

1. Tạo `translations/<locale>/language.json`, rồi chạy `tools/make-lang.js <locale> --extract-only`. Lệnh này tạo `strings.json` với mỗi câu tiếng Trung là một khóa.
2. Dịch từng mục trong `translations/<locale>/strings.json` thẳng từ khóa tiếng Trung, không dịch qua ngôn ngữ khác.
3. Chạy `tools/make-lang.js <locale>` để tạo bản vá cài đặt trong `patches/<locale>/`, rồi chạy `tools/make-zh.js` để cập nhật `translations/zh_CN/strings.json`.
4. Chạy `tests/run.js` để kiểm tra kết quả.

Chi tiết kỹ thuật, quy tắc dùng từ và danh sách kiểm tra đầy đủ có trong [AGENTS.md](AGENTS.md).

## Ghi công

Dự án bắt đầu từ [Lordlorio/Vivo-PC-Suite-PC-Companion-Suite-Chinese-Version-English-Translation](https://github.com/Lordlorio/Vivo-PC-Suite-PC-Companion-Suite-Chinese-Version-English-Translation), bản dịch tiếng Anh cho PC Suite 7.0.5, phát hành theo giấy phép MIT. Từ đó đến nay, dự án đã:

- cập nhật cho PC Suite 7.0.6;
- thêm tiếng Việt, cùng VClaw, Chế độ PC và các cửa sổ dịch vụ đám mây;
- làm lại toàn bộ để mọi ngôn ngữ đều dịch thẳng từ văn bản tiếng Trung của vivo.

## Giấy phép & tuyên bố miễn trừ

Các script, công cụ và tệp từ điển được phát hành theo giấy phép MIT: xem [LICENSE](LICENSE), trong đó vẫn giữ dòng bản quyền của dự án gốc. vivo PC Suite và VClaw thuộc quyền sở hữu của vivo, và kho này không chứa tệp nào của hãng. Đây là dự án cộng đồng không chính thức, không liên kết với vivo.
