"""
model_utils.py - Model loading and inference utilities for FakeReview Detector.
Provides cached loading and inference for the fine-tuned DistilBERT sequence classifier.
"""

import os
from pathlib import Path
from typing import Dict, Any, Optional, Tuple

_tokenizer = None
_model = None
_device = None
_baseline_data = None
_baseline_error = None


PROJECT_ROOT = Path(__file__).resolve().parent.parent


def resolve_model_dir() -> Path:
    """
    Finds the directory containing the DistilBERT model files.
    Checks 'model/distilbert' first, then 'fake_review_model' and project root.
    """
    candidate_dirs = [
        PROJECT_ROOT / "model" / "distilbert",
        PROJECT_ROOT / "fake_review_model",
        PROJECT_ROOT,
    ]
    for p in candidate_dirs:
        if (p / "model.safetensors").exists() or (p / "pytorch_model.bin").exists():
            return p
    return PROJECT_ROOT / "model" / "distilbert"


def load_distilbert_model():
    """
    Loads and caches the fine-tuned DistilBERT tokenizer and sequence classifier.
    Uses GPU if CUDA is available, otherwise CPU.
    """
    global _tokenizer, _model, _device
    if _model is not None:
        return _tokenizer, _model, _device

    import torch
    from transformers import AutoTokenizer, AutoModelForSequenceClassification

    model_dir = resolve_model_dir()
    if not (model_dir / "config.json").exists():
        raise FileNotFoundError(
            f"Model directory '{model_dir}' does not contain 'config.json'. "
            "Please ensure model files exist in 'fake_review_model/' or the project root."
        )

    _device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    _tokenizer = AutoTokenizer.from_pretrained(str(model_dir))
    _model = AutoModelForSequenceClassification.from_pretrained(str(model_dir))
    _model.to(_device)
    _model.eval()

    return _tokenizer, _model, _device


def load_baseline_model() -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    """
    Loads and caches the baseline TF-IDF + Logistic Regression model from joblib.
    Fails gracefully if the file is missing or scikit-learn version mismatch occurs.
    """
    global _baseline_data, _baseline_error
    if _baseline_data is not None or _baseline_error is not None:
        return _baseline_data, _baseline_error

    import joblib

    joblib_path = PROJECT_ROOT / "model" / "baseline_tfidf_lr.joblib"
    if not joblib_path.exists():
        joblib_path = PROJECT_ROOT / "baseline_tfidf_lr.joblib"
    if not joblib_path.exists():
        _baseline_error = f"Baseline model file '{joblib_path.name}' was not found."
        return None, _baseline_error

    try:
        data = joblib.load(str(joblib_path))
        if not isinstance(data, dict) or "tfidf" not in data or "lr" not in data:
            _baseline_error = "Baseline joblib file does not contain expected 'tfidf' and 'lr' keys."
            return None, _baseline_error
        _baseline_data = data
        return _baseline_data, None
    except Exception as exc:
        _baseline_error = (
            f"Failed to load baseline model ({type(exc).__name__}: {str(exc)}). "
            "This typically happens if scikit-learn version differs from training environment."
        )
        return None, _baseline_error


def predict_distilbert(text: str) -> Dict[str, Any]:
    """
    Runs classification inference using fine-tuned DistilBERT.

    Args:
        text: Input review text string.

    Returns:
        Dict with keys:
            verdict: 'Fake' or 'Real'
            confidence: float (0.0 to 100.0)
            prob_real: float (0.0 to 100.0)
            prob_fake: float (0.0 to 100.0)
            word_count: int
            token_count: int
            is_truncated: bool
    """
    import torch

    tokenizer, model, device = load_distilbert_model()

    raw_tokens = tokenizer.encode(text, add_special_tokens=True)
    token_count = len(raw_tokens)
    is_truncated = token_count > 128
    word_count = len(text.strip().split())

    inputs = tokenizer(
        text,
        max_length=128,
        truncation=True,
        padding=False,
        return_tensors="pt"
    )
    inputs = {k: v.to(device) for k, v in inputs.items()}

    with torch.no_grad():
        outputs = model(**inputs)
        probs = torch.softmax(outputs.logits, dim=-1).squeeze().cpu().tolist()

    prob_real = float(probs[0]) * 100.0
    prob_fake = float(probs[1]) * 100.0

    predicted_label = "Fake" if prob_fake >= prob_real else "Real"
    confidence = prob_fake if predicted_label == "Fake" else prob_real

    return {
        "verdict": predicted_label,
        "confidence": confidence,
        "prob_real": prob_real,
        "prob_fake": prob_fake,
        "word_count": word_count,
        "token_count": token_count,
        "is_truncated": is_truncated
    }


def predict_baseline(text: str) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    """
    Runs classification inference using baseline TF-IDF + Logistic Regression model.
    """
    baseline_data, err = load_baseline_model()
    if err or not baseline_data:
        return None, err

    try:
        tfidf = baseline_data["tfidf"]
        lr = baseline_data["lr"]

        vector = tfidf.transform([text])
        probabilities = lr.predict_proba(vector)[0]

        classes = list(lr.classes_)
        idx_0 = classes.index(0) if 0 in classes else 0
        idx_1 = classes.index(1) if 1 in classes else 1

        prob_real = float(probabilities[idx_0]) * 100.0
        prob_fake = float(probabilities[idx_1]) * 100.0

        verdict = "Fake" if prob_fake >= prob_real else "Real"
        confidence = prob_fake if verdict == "Fake" else prob_real

        return {
            "verdict": verdict,
            "confidence": confidence,
            "prob_real": prob_real,
            "prob_fake": prob_fake
        }, None
    except Exception as exc:
        return None, f"Baseline prediction error: {str(exc)}"
