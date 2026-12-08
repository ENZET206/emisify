"""Batas permintaan per IP dalam jendela tetap 60 detik per proses."""
from math import ceil
from threading import Lock
from time import monotonic


class RateLimiter:
    def __init__(self, api_limit: int, chat_limit: int):
        if min(api_limit, chat_limit) < 1:
            raise ValueError("Batas permintaan per menit harus positif")
        self.api_limit = api_limit
        self.chat_limit = chat_limit
        self._counts: dict[str, tuple[int, int]] = {}
        self._reset_at = 0.0
        self._lock = Lock()

    def retry_after(self, client_ip: str, *, chat: bool) -> int:
        """Ambil kuota untuk satu permintaan. Kembalikan 0 jika diizinkan."""
        with self._lock:
            now = monotonic()
            if now >= self._reset_at:
                self._counts.clear()
                self._reset_at = now + 60
            total, chats = self._counts.get(client_ip, (0, 0))
            if total >= self.api_limit or (chat and chats >= self.chat_limit):
                return ceil(self._reset_at - now)
            self._counts[client_ip] = (total + 1, chats + int(chat))
            return 0
