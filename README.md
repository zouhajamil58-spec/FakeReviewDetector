# FakeReview Detector

An interactive machine learning web application to detect computer-generated (Fake) vs. human-written (Real) product reviews. Built with a **Next.js (React + Tailwind CSS)** frontend and a **FastAPI (PyTorch + DistilBERT + EasyOCR)** backend.

- **Frontend Repo / Netlify:** `frontend/` (configured via `netlify.toml`)
- **Dedicated Backend Repo (Render / Docker):** https://github.com/zouhajamil58-spec/FakeReviewDetectorBackend

---

## Architecture & Stack

- **Frontend:** Next.js 14 (App Router) + Tailwind CSS in `frontend/` (Netlify-ready via `netlify.toml`).
- **Backend API:** FastAPI (`backend/api.py`) exposing `/api/health`, `/api/predict`, and `/api/ocr`.
- **Main Model:** Fine-tuned Hugging Face DistilBERT (`model/distilbert/`), trained on the Kaggle Fake Reviews Dataset (max length: 128 tokens).
- **OCR Engine:** EasyOCR (English) for extracting text from uploaded review screenshots.
- **Notebook:** `notebooks/fake_review_detector.ipynb` containing dataset EDA, baseline comparison, DistilBERT fine-tuning, and evaluation.

---

## Project Structure

```text
FakeReviewDetector/
├── backend/
│   ├── api.py                      # FastAPI REST backend
│   ├── model_utils.py              # DistilBERT model loading and inference
│   ├── ocr_utils.py                # EasyOCR text extraction helper
│   └── requirements.txt            # Python dependencies
├── docs/
│   ├── Fake_Review_Detector.pptx
│   ├── Fake_Review_Detector_Guide.pdf
│   └── fake_review_detector.pdf
├── frontend/                       # Next.js 14 + Tailwind CSS web application
│   ├── app/
│   │   ├── page.tsx                # SaaS Landing Page with live ML connection
│   │   ├── layout.tsx              # Root layout and metadata
│   │   └── globals.css             # Inter font, Tailwind utilities, design tokens
│   ├── .env.example                # Environment variable template (NEXT_PUBLIC_API_URL)
│   ├── tailwind.config.ts          # Custom theme colors and radii
│   └── package.json                # Node.js dependencies
├── model/
│   ├── distilbert/                 # Fine-tuned DistilBERT weights & tokenizer (Git LFS)
│   └── baseline_tfidf_lr.joblib    # Pre-trained TF-IDF baseline model
├── notebooks/
│   └── fake_review_detector.ipynb  # Training and evaluation notebook
├── .gitattributes
├── .gitignore
├── Dockerfile                      # Docker image for backend hosting (Render / HF Spaces)
├── netlify.toml                    # Netlify build config for the Next.js frontend
└── README.md                       # Setup & deployment documentation
```

---

## Running Locally (Windows)

### 1. Start the Python FastAPI Model Backend
```powershell
python -m venv .venv
.\.venv\Scripts\pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe backend\api.py
```
*API runs at `http://127.0.0.1:8000` (`GET /api/health`, `POST /api/predict`, `POST /api/ocr`).*

### 2. Start the Next.js Frontend
In a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
*Next.js runs at `http://localhost:3000`.*

---

## Deploying to Netlify + Render

1. **Backend on Render:** Deploy https://github.com/zouhajamil58-spec/FakeReviewDetectorBackend as a **Docker** Web Service on Render.
2. **Frontend on Netlify:** Connect this repository to **Netlify** (uses `netlify.toml` with `base = "frontend"` and `command = "npm run build"`).
3. In Netlify **Site configuration -> Environment variables**, set:
   ```text
   NEXT_PUBLIC_API_URL=https://your-render-service.onrender.com
   ```
4. Trigger a deploy on Netlify.
