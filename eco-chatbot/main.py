from dotenv import load_dotenv
load_dotenv()

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

import chatbot
import storage


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    storage.tutup()  # tutup koneksi database saat server berhenti


app = FastAPI(title="EcoBot API", lifespan=lifespan)

# Domain website yang boleh memanggil API ini, pisahkan dengan koma di .env.
# Contoh: ALLOWED_ORIGINS=https://websiteanda.com,https://www.websiteanda.com
_origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=_origins, allow_methods=["GET", "POST", "DELETE"], allow_headers=["*"])


@app.exception_handler(Exception)
async def tangani_error(request: Request, exc: Exception):
    # Endpoint /history: database mati -> 503 dengan pesan jelas, bukan 500 kosong.
    if storage.error_database(exc):
        return JSONResponse(status_code=503, content={"detail": f"Database tidak bisa dihubungi: {exc}"})
    return JSONResponse(status_code=500, content={"detail": "Terjadi kesalahan di server."})


class ChatRequest(BaseModel):
    user_id: str = Field(min_length=1, max_length=100)
    message: str = Field(min_length=1, max_length=2000)


@app.post("/chat")
def chat(req: ChatRequest):
    return {"reply": chatbot.chat(req.user_id, req.message)}


@app.get("/history/{user_id}")
def history(user_id: str, limit: int = Query(100, ge=1, le=500)):
   
    return {"messages": chatbot.riwayat(user_id, limit)}


@app.delete("/history/{user_id}")
def hapus_history(user_id: str):
    return {"deleted": chatbot.hapus_riwayat(user_id)}


@app.get("/health")
def health():
    return {"status": "ok"}
