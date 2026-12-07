# FakeReview Detector

Detects whether a product review is **Fake** (computer-generated) or **Real** (human-written) using a fine-tuned **DistilBERT** model.

## Project Files
```text
FakeReviewDetector/
├── backend/       # FastAPI server + DistilBERT inference
├── frontend/      # Next.js + Tailwind CSS website
├── model/         # Saved DistilBERT weights & tokenizer
├── notebooks/     # Training & evaluation notebook
└── netlify.toml   # Netlify build config
```

## Run Locally
1. **Backend:** `.\.venv\Scripts\python.exe backend\api.py`
2. **Frontend:** `cd frontend; npm run dev` → **http://localhost:3000**
