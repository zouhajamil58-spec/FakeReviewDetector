"""
model_utils.py - Loads the fine-tuned DistilBERT model and runs predictions.
"""

from pathlib import Path
from typing import Dict, Any
import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification

PROJECT_ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = PROJECT_ROOT / "model" / "distilbert"

_tokenizer = None
_model = None
_device = None


def load_distilbert_model():
    """Load DistilBERT once and cache it in memory."""
    global _tokenizer, _model, _device
    if _model is not None:
        return _tokenizer, _model, _device

    if not (MODEL_DIR / "config.json").exists():
        raise FileNotFoundError(f"Model files not found in '{MODEL_DIR}'.")

    _device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    _tokenizer = AutoTokenizer.from_pretrained(str(MODEL_DIR))
    _model = AutoModelForSequenceClassification.from_pretrained(str(MODEL_DIR))
    _model.to(_device)
    _model.eval()
    return _tokenizer, _model, _device


def predict_distilbert(text: str) -> Dict[str, Any]:
    """Predict whether a review is Fake or Real."""
    tokenizer, model, device = load_distilbert_model()

    token_count = len(tokenizer.encode(text, add_special_tokens=True))
    word_count = len(text.strip().split())

    inputs = tokenizer(text, max_length=128, truncation=True, return_tensors="pt")
    inputs = {k: v.to(device) for k, v in inputs.items()}

    with torch.no_grad():
        probs = torch.softmax(model(**inputs).logits, dim=-1).squeeze().cpu().tolist()

    prob_real = float(probs[0]) * 100.0
    prob_fake = float(probs[1]) * 100.0
    verdict = "Fake" if prob_fake >= prob_real else "Real"

    return {
        "verdict": verdict,
        "confidence": prob_fake if verdict == "Fake" else prob_real,
        "prob_real": prob_real,
        "prob_fake": prob_fake,
        "word_count": word_count,
        "token_count": token_count,
        "is_truncated": token_count > 128,
    }
