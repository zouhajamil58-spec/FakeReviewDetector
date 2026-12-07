"""
api.py - FastAPI backend for FakeReview Detector.
Provides REST endpoints for DistilBERT review classification.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

try:
    from backend.model_utils import predict_distilbert
except ImportError:
    from model_utils import predict_distilbert

app = FastAPI(title="FakeReview Detector API", version="1.0.0")

# Enable CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PredictRequest(BaseModel):
    text: str


@app.get("/api/health")
def health_check():
    return {"status": "ok", "model": "DistilBERT", "framework": "PyTorch / Transformers"}


@app.post("/api/predict")
def predict_endpoint(req: PredictRequest):
    text = req.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Review text cannot be empty.")
    try:
        result = predict_distilbert(text)
        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000, reload=False)
