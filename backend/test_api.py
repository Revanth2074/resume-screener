"""
Quick smoke test for the /api/match endpoint.
Run: .venv\Scripts\python.exe test_api.py
"""
import io
import json
import sys
import requests
from docx import Document

BASE = "http://127.0.0.1:8000"

def make_docx(text: str) -> bytes:
    doc = Document()
    doc.add_paragraph(text)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()

# --- Health check ---
print("=== Health Check ===")
try:
    r = requests.get(f"{BASE}/api/health", timeout=5)
    print(f"Status: {r.status_code}  Body: {r.json()}")
except Exception as e:
    print(f"FAILED: {e}")
    sys.exit(1)

# --- Match with real DOCX files ---
print("\n=== POST /api/match ===")
files = [
    ("resumes", ("ARJUN_MEHTA.DOCX", make_docx(
        "Python developer 5 years. Expert in FastAPI, Docker, AWS, REST API, microservices, agile, CI/CD, Git."
    ), "application/octet-stream")),
    ("resumes", ("KARAN_SHAH.DOCX", make_docx(
        "Java Spring Boot developer. SQL, PostgreSQL, Kubernetes, unit testing, system design."
    ), "application/octet-stream")),
    ("resumes", ("PRIYA_NAIR.DOCX", make_docx(
        "React JavaScript TypeScript frontend developer with Node.js Express GraphQL experience."
    ), "application/octet-stream")),
]
data = {
    "job_description_text": "We are looking for a Python FastAPI backend developer with Docker and AWS experience, strong in REST API design and microservices.",
    "top_n": "3",
    "semantic_weight": "0.7",
    "skill_weight": "0.3",
}
try:
    r = requests.post(f"{BASE}/api/match", data=data, files=files, timeout=60)
    print(f"HTTP Status: {r.status_code}")
    if r.status_code == 200:
        body = r.json()
        print(f"Run ID: {body.get('run_id')}")
        print(f"Job: {body.get('job_title')}")
        print(f"Results: {len(body.get('results', []))}")
        for c in body.get("results", []):
            print(f"  [{c['rank']}] {c['filename']}  score={c['overall_score']:.3f}  verdict={c['verdict']}")
        print("\nSUCCESS")
    else:
        print("ERROR body:", json.dumps(r.json(), indent=2))
except Exception as exc:
    import traceback
    print("EXCEPTION:")
    traceback.print_exc()
