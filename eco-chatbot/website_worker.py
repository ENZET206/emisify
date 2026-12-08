"""One website turn. Express owns the authenticated user, history and calculations."""
import json
import sys

from dotenv import load_dotenv

load_dotenv()
# Reserve stdout for messages to Express. Libraries may print diagnostics.
protocol = sys.stdout
sys.stdout = sys.stderr

import chatbot


def request(tool, **args):
    print(json.dumps({"tool": tool, "args": args}), file=protocol, flush=True)
    response = json.loads(input())
    return response.get("result", response)


def kolom_kalkulator(activity: str, sub_type: str) -> dict:
    """Get the website form fields, allowed values, defaults and units before calculating."""
    return {"fields": request("fields", activity=activity, subType=sub_type)}


def hitung_aktivitas(activity: str, sub_type: str, inputs_json: str, simpan: bool = False) -> dict:
    """Calculate with Emisify. inputs_json is a JSON object of website form values.
    Use simpan=true exactly once only when the user explicitly asks to record the activity.
    """
    inputs = json.loads(inputs_json) if isinstance(inputs_json, str) else inputs_json
    if not isinstance(inputs, dict):
        return {"error": "inputs_json must be an object"}
    return request("save" if simpan is True else "preview", activity=activity, subType=sub_type, inputs=inputs)


def perjalanan_motor(jarak_km: float, simpan: bool, bahan_bakar: str = "pertalite", tanggal: str = "") -> dict:
    """Hitung perjalanan motor sekali jalan. Jika pengguna meminta catat/simpan, isi simpan=true.
    Bahan bakar: pertalite atau pertamax untuk bensin, electric untuk listrik.
    Tanggal YYYY-MM-DD, kosong untuk hari ini. Merek, model, tahun dan transmisi tidak diperlukan.
    """
    inputs = {"vehicle": "motor", "fuel": bahan_bakar, "frequency": "once", "distanceKm": jarak_km}
    if tanggal:
        inputs["activityDate"] = tanggal
    return request("save" if simpan is True else "preview", activity="transport", subType="private", inputs=inputs)


def answer(turn):
    system = (turn["system"] + "\nUse hitung_aktivitas for all activity emissions. Look up unfamiliar fields with kolom_kalkulator. "
              "Use the returned resultKg and factor. Never calculate these yourself. Ask for missing inputs. "
              "For a single motorcycle trip ALWAYS call perjalanan_motor. Only distance and fuel are required. "
              "For appliance wattage and runtime use electricity/device with watt per unit, hoursPerDay, days and units (one day and one unit for a single use). "
              "For known kWh use electricity/kwh with kwh and period (day, week, month). For a bill use electricity/bill. "
              "Report the returned quantity in kWh and resultKg in kg CO2e for electricity. The server defaults activityDate to today. Save only on an explicit request to record. "
              "Dataset vehicle comparisons are informational. Website categories/subtypes: "
              + json.dumps(turn["categories"]) + ". Today: " + turn["today"])
    lookup_names = {"cari_pengetahuan", "info_emisi_mobil", "jelajahi_dataset_mobil", "alternatif_mobil_irit"}
    tools = [perjalanan_motor, kolom_kalkulator, hitung_aktivitas]
    tools.extend(fn for fn in chatbot._tools_untuk("") if fn.__name__ in lookup_names)
    if chatbot.PROVIDER == "gemini":
        from google import genai
        from google.genai import types
        import os
        history = [types.Content(role="user" if m["role"] == "user" else "model",
                                 parts=[types.Part(text=m["content"])]) for m in turn["history"]]
        with genai.Client(api_key=os.getenv("GEMINI_API_KEY")) as client:
            chat = client.chats.create(model=chatbot.GEMINI_MODEL, history=history,
                                       config=types.GenerateContentConfig(system_instruction=system, tools=tools))
            return chat.send_message(turn["message"]).text
    return chatbot.jalankan_ollama(system, turn["history"], [{"role": "user", "content": turn["message"]}], tools)


if __name__ == "__main__":
    print(json.dumps({"reply": answer(json.loads(input()))}), file=protocol, flush=True)
