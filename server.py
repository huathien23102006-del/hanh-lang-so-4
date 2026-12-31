"""Backend FastAPI cho game 'Hành Lang Số 4'.

Sử dụng trực tiếp cấu trúc dữ liệu Hàng đợi (Queue - FIFO) từ src/queue_ds.py để:
1. Lưu hàng đợi sự kiện game theo thời gian thực (event_queue).
2. Xếp hàng xử lý điểm số người chơi gửi lên (score_queue) trước khi ghi vào bảng xếp hạng.
3. Phục vụ trực tiếp giao diện web của game trên cùng 1 server (deploy miễn phí lên Render).
"""

from datetime import datetime, timezone
import json
from pathlib import Path
from typing import List, Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from src.queue_ds import Queue

BASE_DIR = Path(__file__).resolve().parent
# Hỗ trợ cả khi chạy cục bộ (thư mục web/) lẫn khi chạy trên GitHub repo root
WEB_DIR = BASE_DIR / "web" if (BASE_DIR / "web" / "index.html").exists() else BASE_DIR
DATA_FILE = BASE_DIR / "scores.json"

app = FastAPI(
    title="Hành Lang Số 4 — API (Queue FIFO)",
    version="1.0.0",
    description="Backend FastAPI dùng lớp Queue (danh sách liên kết đơn O(1)) từ src/queue_ds.py",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Hai hàng đợi FIFO cài đặt bằng src/queue_ds.py ---
event_queue: Queue = Queue(max_size=30)
score_queue: Queue = Queue(max_size=50)
total_events_processed = 0


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%H:%M:%S")


def _load_scores() -> List[dict]:
    if DATA_FILE.exists():
        try:
            data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
            if isinstance(data, list):
                return data
        except Exception:
            pass
    return []


def _save_scores(scores: List[dict]) -> None:
    try:
        DATA_FILE.write_text(
            json.dumps(scores[:100], ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
    except Exception:
        pass


leaderboard: List[dict] = _load_scores()


class EventIn(BaseModel):
    player: str = Field(default="Ẩn danh", max_length=32)
    event_type: str = Field(max_length=40)
    message: str = Field(default="", max_length=160)


class ScoreIn(BaseModel):
    player: str = Field(default="Ẩn danh", max_length=32)
    victory: bool
    elapsed_sec: float = Field(ge=0.0, le=36000.0)
    fuses: int = Field(ge=0, le=5)


def _sort_key(item: dict):
    # Ưu tiên người thoát thành công (nhanh nhất trước), sau đó nhiều cầu chì nhất & thời gian lâu nhất
    if item.get("victory"):
        return (0, float(item.get("elapsed_sec", 9999)))
    return (1, -int(item.get("fuses", 0)), -float(item.get("elapsed_sec", 0)))


def _flush_score_queue() -> Optional[dict]:
    """Lấy lần lượt từng lượt nộp điểm ra khỏi score_queue (FIFO) và cập nhật bảng xếp hạng."""
    last_entry = None
    while not score_queue.is_empty():
        entry = score_queue.dequeue()
        if entry is None:
            continue
        leaderboard.append(entry)
        last_entry = entry
    if last_entry is not None:
        leaderboard.sort(key=_sort_key)
        del leaderboard[50:]
        _save_scores(leaderboard)
    return last_entry


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "event_queue_size": event_queue.size(),
        "leaderboard_count": len(leaderboard),
        "total_events": total_events_processed,
    }


@app.get("/api/queue")
def get_queue():
    """Trả về toàn bộ phần tử trong hàng đợi FIFO (đầu -> cuối)."""
    items = event_queue.to_list()
    return {
        "algorithm": "FIFO Queue (Singly Linked List, O(1))",
        "max_size": event_queue.max_size,
        "size": event_queue.size(),
        "peek": event_queue.peek(),
        "total_events": total_events_processed,
        "items": items,
    }


@app.post("/api/events")
def push_event(payload: EventIn):
    """Đưa sự kiện mới vào cuối hàng đợi event_queue (enqueue)."""
    global total_events_processed
    total_events_processed += 1
    entry = {
        "id": total_events_processed,
        "time": _now_iso(),
        "player": payload.player.strip() or "Ẩn danh",
        "event_type": payload.event_type.strip(),
        "message": payload.message.strip(),
    }
    event_queue.enqueue(entry)
    return {"ok": True, "enqueued": entry, "queue_size": event_queue.size()}


@app.delete("/api/queue/oldest")
def pop_oldest_event():
    """Lấy và xóa sự kiện cũ nhất ở đầu hàng đợi event_queue (dequeue - FIFO)."""
    removed = event_queue.dequeue()
    return {"ok": removed is not None, "dequeued": removed, "queue_size": event_queue.size()}


@app.get("/api/leaderboard")
def get_leaderboard():
    return {"top": leaderboard[:10], "total": len(leaderboard)}


@app.post("/api/scores")
def submit_score(payload: ScoreIn):
    """Xếp lượt chơi vào score_queue (FIFO), xử lý lưu vào bảng xếp hạng và ghi vào event_queue."""
    global total_events_processed
    name = payload.player.strip() or "Ẩn danh"
    entry = {
        "player": name,
        "victory": payload.victory,
        "elapsed_sec": round(payload.elapsed_sec, 1),
        "fuses": payload.fuses,
        "time": _now_iso(),
    }
    score_queue.enqueue(entry)
    saved = _flush_score_queue()

    total_events_processed += 1
    msg = (
        f"{name} ĐÃ THOÁT HIỂM sau {entry['elapsed_sec']}s!"
        if payload.victory
        else f"{name} bị bắt ({payload.fuses}/5 cầu chì, {entry['elapsed_sec']}s)"
    )
    event_queue.enqueue(
        {
            "id": total_events_processed,
            "time": entry["time"],
            "player": name,
            "event_type": "VICTORY" if payload.victory else "GAMEOVER",
            "message": msg,
        }
    )
    return {"ok": True, "saved": saved, "top": leaderboard[:10]}


# Phục vụ file tĩnh của game web (index.html, style.css, game.js)
@app.get("/")
def serve_index():
    return FileResponse(WEB_DIR / "index.html")


@app.get("/style.css")
def serve_css():
    return FileResponse(WEB_DIR / "style.css")


@app.get("/game.js")
def serve_js():
    return FileResponse(WEB_DIR / "game.js")


# Phòng trường hợp có thêm assets sau này
app.mount("/static", StaticFiles(directory=str(WEB_DIR)), name="static")
