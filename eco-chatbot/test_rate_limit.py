import pytest
from fastapi.testclient import TestClient

import main
import rate_limit


@pytest.fixture
def clock(monkeypatch):
    now = [100.0]
    monkeypatch.setattr(rate_limit, "monotonic", lambda: now[0])
    monkeypatch.setattr(main, "limiter", rate_limit.RateLimiter(api_limit=3, chat_limit=1))
    return now


def test_kuota_chat_dan_waktu_tunggu(clock, monkeypatch):
    calls = []

    def reply(user_id, message):
        calls.append(message)
        return "ok"

    monkeypatch.setattr(main.chatbot, "chat", reply)
    body = {"user_id": "pengguna", "message": "Halo"}
    with TestClient(main.app) as client:
        assert client.post("/chat", json=body).status_code == 200
        clock[0] += 1.5
        blocked = client.post("/chat", json=body, headers={"Origin": "https://contoh.test"})
        assert blocked.status_code == 429
        assert blocked.headers["Retry-After"] == "59"
        assert "retry-after" in blocked.headers["Access-Control-Expose-Headers"].lower()
        assert calls == ["Halo"]
        assert client.get("/history/pengguna").status_code == 200
        clock[0] += 58.5
        assert client.post("/chat", json=body).status_code == 200


def test_kuota_api_per_ip(clock, monkeypatch):
    monkeypatch.setattr(main.chatbot, "chat", lambda *_: "ok")
    with TestClient(main.app, client=("192.0.2.1", 1234)) as client:
        assert client.get("/history/a").status_code == 200
        assert client.delete("/history/a").status_code == 200
        assert client.post("/chat", json={"user_id": "a", "message": "Halo"}).status_code == 200
        assert client.get("/history/a").status_code == 429
        assert client.get("/health").status_code == 200
        preflight = client.options("/chat", headers={
            "Origin": main._origins[0], "Access-Control-Request-Method": "POST",
        })
        assert preflight.status_code == 200

    with TestClient(main.app, client=("192.0.2.2", 1234)) as other:
        assert other.get("/history/a").status_code == 200
