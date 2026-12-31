# Hành Lang Số 4 — Web + Python FastAPI (`Queue` FIFO)

Game kinh dị sinh tồn góc nhìn thứ nhất phong cách **PS1 / VHS Retro**, tích hợp **Backend Python FastAPI** sử dụng trực tiếp cấu trúc dữ liệu **Hàng đợi (`Queue` - FIFO)** cài đặt bằng danh sách liên kết đơn (`O(1)`) trong `src/queue_ds.py`.

## Chơi ngay
- **GitHub Pages (tĩnh):** https://huathien23102006-del.github.io/hanh-lang-so-4/
- **Chạy kèm Python FastAPI (BXH & Hàng đợi sự kiện trực tiếp):** Deploy miễn phí lên **Render.com** từ repo này!

## API Backend (`server.py`)
| Method | Endpoint | Chức năng |
| --- | --- | --- |
| `GET` | `/api/health` | Kiểm tra trạng thái server & kích thước hàng đợi |
| `GET` | `/api/queue` | Xem toàn bộ sự kiện trong `event_queue` (FIFO: `HEAD` → `TAIL`) |
| `POST` | `/api/events` | `enqueue` sự kiện game mới vào cuối hàng đợi |
| `DELETE` | `/api/queue/oldest` | `dequeue` lấy & xóa sự kiện cũ nhất ở đầu hàng đợi |
| `GET` | `/api/leaderboard` | Xem Top 10 người chơi |
| `POST` | `/api/scores` | Xếp lượt chơi vào `score_queue` (FIFO) rồi cập nhật bảng xếp hạng |

## Cách deploy miễn phí lên Render (`*.onrender.com`)
1. Đăng nhập https://render.com bằng tài khoản GitHub.
2. Chọn **New + → Blueprint** (hoặc **Web Service**) và chọn repo `huathien23102006-del/hanh-lang-so-4`.
3. Nếu dùng **Blueprint**, Render tự đọc sẵn `render.yaml` (`pip install -r requirements-server.txt` và `uvicorn server:app --host 0.0.0.0 --port $PORT`).
4. Chọn gói **Free** → **Apply / Create Web Service** → nhận link `https://hanh-lang-so-4.onrender.com`!

## Chạy cục bộ bằng Python
```powershell
pip install -r requirements-server.txt
uvicorn server:app --reload
```
Mở `http://127.0.0.1:8000` để chơi kèm Bảng xếp hạng & Hàng đợi FIFO live!
