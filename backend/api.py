"""
api.py - FastAPI backend for FakeReview Detector.
Provides REST endpoints for DistilBERT review classification and EasyOCR image extraction.
"""

import io
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from PIL import Image

try:
    from backend.model_utils import predict_distilbert
    from backend.ocr_utils import extract_text_from_image
except ImportError:
    from model_utils import predict_distilbert
    from ocr_utils import extract_text_from_image

app = FastAPI(title="FakeReview Detector API", version="1.0.0")

# Enable CORS for Next.js frontend (localhost:3000)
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

@app.post("/api/ocr")
async def ocr_endpoint(file: UploadFile = File(...)):
    try:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents))
        extracted_text, error = extract_text_from_image(image)
        if error:
            return {"text": "", "error": error}
        return {"text": extracted_text, "error": None}
    except Exception as exc:
        return {"text": "", "error": f"Failed to process image: {str(exc)}"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000, reload=False)
