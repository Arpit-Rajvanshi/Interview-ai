import os
from dotenv import load_dotenv
import google.generativeai as genai

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
model_name = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")

print(f"API Key: {api_key}")
print(f"Model Name: {model_name}")

if not api_key:
    print("Error: GEMINI_API_KEY not found in env.")
    exit(1)

genai.configure(api_key=api_key)

try:
    print("Listing models...")
    for m in genai.list_models():
        print(f" - {m.name}")
    
    print("\nAttempting basic generation...")
    model = genai.GenerativeModel(model_name)
    response = model.generate_content("Hello! What model are you?")
    print(f"Response: {response.text}")
except Exception as e:
    print(f"Error occurred: {e}")
