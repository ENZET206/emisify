from dotenv import load_dotenv
load_dotenv()
from knowledge_base import ingest

if __name__ == "__main__":
    print(f"{ingest('docs')} chunk berhasil disimpan.")
