"""
ocr_utils.py - OCR extraction utilities using EasyOCR for FakeReview Detector.
"""

from typing import Optional, Tuple
import numpy as np
from PIL import Image

_ocr_reader = None


def load_ocr_reader():
    """
    Loads and caches the EasyOCR Reader for English in memory.
    Uses GPU if CUDA is available, otherwise CPU.
    """
    global _ocr_reader
    if _ocr_reader is not None:
        return _ocr_reader

    import easyocr
    import torch

    gpu = torch.cuda.is_available()
    _ocr_reader = easyocr.Reader(["en"], gpu=gpu)
    return _ocr_reader


def extract_text_from_image(image: Image.Image) -> Tuple[str, Optional[str]]:
    """
    Extract text from a PIL Image using EasyOCR.

    Returns:
        Tuple[str, Optional[str]]: (extracted_text, error_message)
    """
    try:
        if image is None:
            return "", "No image provided."

        img_array = np.array(image.convert("RGB"))
        reader = load_ocr_reader()
        results = reader.readtext(img_array, detail=0)

        if not results:
            return "", "No readable text detected in this image. Please ensure the screenshot is clear."

        extracted_text = " ".join(r.strip() for r in results if r.strip())
        if not extracted_text:
            return "", "Extracted text was blank after processing."

        return extracted_text, None
    except Exception as exc:
        return "", f"OCR extraction error: {str(exc)}"
