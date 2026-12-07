# FakeReview Detector

Detects whether a product review is **Fake** (computer-generated) or **Real** (human-written) using a fine-tuned **DistilBERT** model.

## Folder Structure

```text
FakeReviewDetector/
├── backend/       # FastAPI server + DistilBERT inference
├── frontend/      # Next.js + Tailwind CSS website
├── model/         # Saved DistilBERT weights & baseline model
├── notebooks/     # Jupyter notebook (training & evaluation)
├── docs/          # Slides and project guide
└── netlify.toml   # Netlify config for frontend/
```

## Run Locally

1. **Start Backend:**
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\pip install -r backend\requirements.txt
   .\.venv\Scripts\python.exe backend\api.py
   ```
2. **Start Frontend (new terminal):**
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
   Open **http://localhost:3000**.

## Live Hosting
- **Frontend (Netlify):** Connects to this repo (`netlify.toml` builds `frontend/`). Set `NEXT_PUBLIC_API_URL` in Netlify to your backend URL.
- **Backend (Render):** Hosted from [FakeReviewDetectorBackend](https://github.com/zouhajamil58-spec/FakeReviewDetectorBackend).
