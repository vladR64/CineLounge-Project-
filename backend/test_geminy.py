"""
Script de test IZOLAT pentru Gemini.
Rulează: python test_gemini.py
Asta ne arată EXACT ce eroare dă API-ul, fără tot codul aplicației.
"""

import os
from dotenv import load_dotenv
import google.generativeai as genai

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

print("=" * 50)
print("TEST GEMINI IZOLAT")
print("=" * 50)

# 1. Verificăm cheia
if not api_key:
    print("❌ GEMINI_API_KEY nu există în .env!")
    exit()
print(f"✅ Cheie găsită: {api_key[:10]}...{api_key[-4:]}")

genai.configure(api_key=api_key)

# 2. Listăm modelele disponibile
print("\n--- MODELE DISPONIBILE ---")
try:
    for m in genai.list_models():
        if 'generateContent' in m.supported_generation_methods:
            print(f"  • {m.name.replace('models/', '')}")
except Exception as e:
    print(f"❌ Eroare la listare: {e}")

# 3. Testăm fiecare model cu un prompt SIMPLU
test_models = [
    'gemini-2.0-flash-lite',
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-flash-latest',
]

print("\n--- TEST PROMPT SIMPLU PE FIECARE MODEL ---")
for model_name in test_models:
    print(f"\n🧪 Testez {model_name}...")
    try:
        model = genai.GenerativeModel(model_name)
        response = model.generate_content("Spune doar 'salut' in romana.")
        print(f"   ✅ FUNCȚIONEAZĂ! Răspuns: {response.text.strip()[:60]}")
    except Exception as e:
        error_type = type(e).__name__
        error_msg = str(e)
        print(f"   ❌ EROARE [{error_type}]")
        print(f"      {error_msg[:200]}")

print("\n" + "=" * 50)
print("TEST TERMINAT")
print("=" * 50)
