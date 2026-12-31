"""Cấu trúc dữ liệu Hàng đợi (Queue - FIFO: First In, First Out) cài đặt bằng Danh sách liên kết đơn.

Hỗ trợ các thao tác chuẩn với độ phức tạp O(1):
- enqueue(item): Thêm phần tử vào cuối hàng đợi
- dequeue(): Lấy và xóa phần tử ở đầu hàng đợi
- peek(): Xem phần tử ở đầu hàng đợi mà không xóa
- is_empty(): Kiểm tra hàng đợi rỗng
- is_full(): Kiểm tra hàng đợi đầy (nếu có giới hạn max_size)
- size(): Số phần tử hiện có
- clear(): Xóa toàn bộ phần tử
- to_list(): Trả về danh sách phần tử từ đầu đến cuối để hiển thị
"""

from typing import Any, Generic, List, Optional, TypeVar

T = TypeVar("T")


class _Node(Generic[T]):
    __slots__ = ("value", "next")

    def __init__(self, value: T):
        self.value: T = value
        self.next: Optional["_Node[T]"] = None


class Queue(Generic[T]):
    def __init__(self, max_size: Optional[int] = None):
        self._head: Optional[_Node[T]] = None
        self._tail: Optional[_Node[T]] = None
        self._size: int = 0
        self.max_size: Optional[int] = max_size

    def is_empty(self) -> bool:
        return self._head is None

    def is_full(self) -> bool:
        return self.max_size is not None and self._size >= self.max_size

    def size(self) -> int:
        return self._size

    def __len__(self) -> int:
        return self._size

    def enqueue(self, item: T) -> bool:
        """Thêm phần tử vào cuối hàng đợi (O(1)).

        Nếu hàng đợi đã đạt max_size, loại bỏ phần tử cũ nhất ở đầu để giữ dữ liệu mới nhất.
        """
        if self.is_full():
            self.dequeue()
        node = _Node(item)
        if self._tail is None:
            self._head = node
            self._tail = node
        else:
            self._tail.next = node
            self._tail = node
        self._size += 1
        return True

    def dequeue(self) -> Optional[T]:
        """Lấy và xóa phần tử ở đầu hàng đợi theo nguyên tắc FIFO (O(1))."""
        if self._head is None:
            return None
        value = self._head.value
        self._head = self._head.next
        if self._head is None:
            self._tail = None
        self._size -= 1
        return value

    def peek(self) -> Optional[T]:
        """Xem phần tử đầu hàng đợi mà không xóa (O(1))."""
        return None if self._head is None else self._head.value

    def clear(self) -> None:
        self._head = None
        self._tail = None
        self._size = 0

    def to_list(self) -> List[T]:
        items: List[T] = []
        cur = self._head
        while cur is not None:
            items.append(cur.value)
            cur = cur.next
        return items

    def __repr__(self) -> str:
        return f"Queue(front -> {self.to_list()})"
