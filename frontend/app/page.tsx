"use client";

import React, { useEffect, useState } from "react";

interface PredictionResult {
  verdict: "Fake" | "Real";
  confidence: number;
  prob_real: number;
  prob_fake: number;
  word_count: number;
  token_count: number;
  is_truncated: boolean;
}

const FAKE_SAMPLES = [
  {
    title: "1. Smartwatch",
    text: "I got this smartwatch a month ago and I am very happy with it. It tracks my steps and my sleep and the screen is bright and easy to read. The battery lasts a long time and it looks great on my wrist. I would recommend it to anyone who wants a good smartwatch. Great product.",
  },
  {
    title: "2. Laptop",
    text: "This laptop is perfect for my needs. It is fast and lightweight and the screen looks amazing. I use it for work and for watching videos and it never slows down. The keyboard is comfortable and the battery is very good. Highly recommend this to everyone. Five stars.",
  },
  {
    title: "3. Wireless mouse",
    text: "Great mouse for the price. It is comfortable to hold and works well on my desk. It connected to my computer right away and I have had no problems with it. The color is nice and it feels well made. Would buy again.",
  },
  {
    title: "4. Bluetooth earbuds",
    text: "These earbuds are amazing. The sound is clear and the bass is good. They are comfortable to wear all day and the case is easy to carry. My husband liked them so much that he ordered a pair too. Very happy with my purchase.",
  },
  {
    title: "5. Tablet",
    text: "I bought this tablet for my son and he uses it every day. The screen is clear and the games run smoothly. It was easy to set up and the price was very reasonable. It arrived on time and in good condition. I am satisfied with this product.",
  },
];

const REAL_SAMPLES = [
  {
    title: "1. Smartwatch",
    text: "Step count runs about 10% high compared to my phone, especially when I’m pushing a stroller. Sleep tracking is decent but it thinks I’m asleep when I’m just lying there reading. Battery is 2 days, not the 5 on the box. The strap started peeling at the buckle around week six.",
  },
  {
    title: "2. Laptop",
    text: "16GB RAM and the fans are quiet until you open more than 15 Chrome tabs, then it sounds like a hairdryer. Screen is dim outdoors, forget working at a cafe window seat. Keyboard has good travel though. Trackpad clicks are a bit mushy. Paid $649, probably worth it on sale, not at full price.",
  },
  {
    title: "3. Wireless mouse",
    text: "Scroll wheel started double-scrolling after about 2 months. Googled it, apparently a common issue with this model. Support sent a replacement without any fuss, so that’s something. The side buttons are in a weird spot, I keep hitting them with my thumb.",
  },
  {
    title: "4. Bluetooth earbuds",
    text: "Case is bigger than my old pair and doesn’t fit in the coin pocket of my jeans. ANC is okay on the train, useless on a plane. Left bud lost connection twice in the first week, a firmware update seemed to fix it. Honestly the transparency mode is the best part.",
  },
  {
    title: "5. Tablet",
    text: "Got it for my kid’s school stuff. Screen is fine, speakers are tinny, and 32GB fills up fast once you install anything. It’s laggy when more than 2 apps are open. The case I bought separately is what actually saved it after he dropped it on the stairs.",
  },
];

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

export default function Home() {
  const [reviewText, setReviewText] = useState("");
  const [inputMode, setInputMode] = useState<"paste" | "upload">("paste");
  const [sampleTab, setSampleTab] = useState<"fake" | "real">("fake");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Wake up the Render backend as soon as the site loads and keep it warm every 10 minutes
  useEffect(() => {
    const pingBackend = () => {
      fetch(`${API_BASE_URL}/api/health`, { method: "GET", cache: "no-store" }).catch(() => {});
    };
    pingBackend();
    const interval = setInterval(pingBackend, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setOcrError(null);
      const reader = new FileReader();
      reader.onload = (ev) => {
        setImagePreview(ev.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleExtractOcr = async () => {
    if (!selectedFile) return;
    setIsOcrLoading(true);
    setOcrError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch(`${API_BASE_URL}/api/ocr`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        setOcrError(data.error || "Failed to extract text from image.");
      } else {
        setReviewText(data.text);
      }
    } catch {
      setOcrError(`Could not connect to OCR backend service (${API_BASE_URL}).`);
    } finally {
      setIsOcrLoading(false);
    }
  };

  const handleAnalyze = async () => {
    const trimmed = reviewText.trim();
    setPrediction(null);
    setErrorMessage(null);
    setWarningMessage(null);

    if (!trimmed) {
      setWarningMessage("Please enter or paste a review before analyzing.");
      return;
    }

    const words = trimmed.split(/\s+/).filter(Boolean).length;
    if (words < 5) {
      setWarningMessage(
        `Review is very short (${words} words). Short texts lack sufficient context and predictions may be less reliable.`
      );
    }

    setIsLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/predict`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: trimmed }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `Server returned error ${res.status}`);
      }

      const data: PredictionResult = await res.json();
      setPrediction(data);
    } catch (err: unknown) {
      const isRemoteSite =
        typeof window !== "undefined" &&
        window.location.hostname !== "localhost" &&
        window.location.hostname !== "127.0.0.1";
      if (isRemoteSite && API_BASE_URL.includes("127.0.0.1")) {
        setErrorMessage(
          "Backend API is not configured for this live site. Set NEXT_PUBLIC_API_URL in Netlify Environment Variables to your deployed FastAPI backend URL and redeploy."
        );
      } else {
        const msg = err instanceof Error ? err.message : `Failed to connect to model backend (${API_BASE_URL}).`;
        setErrorMessage(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#101828] selection:bg-[#2563EB]/20 selection:text-[#14264F]">
      {/* Subtle Grid Pattern in Header / Hero */}
      <div className="absolute inset-0 top-0 h-[720px] bg-[linear-gradient(to_right,#EBF2FE_1px,transparent_1px),linear-gradient(to_bottom,#EBF2FE_1px,transparent_1px)] bg-[size:36px_36px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-10" />

      {/* Main Container */}
      <div className="max-w-[1140px] mx-auto px-6 pt-6 pb-12">
        {/* Navigation Bar (Height: ~84px) */}
        <header className="flex items-center justify-between py-6 mb-12">
          <a href="#" className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-[#101828] no-underline">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L3 7V12C3 17.52 6.84 22.74 12 24C17.16 22.74 21 17.52 21 12V7L12 2Z" fill="#14264F" />
              <path d="M12 7.5L13.39 10.31L16.5 10.76L14.25 12.95L14.78 16.04L12 14.58L9.22 16.04L9.75 12.95L7.5 10.76L10.61 10.31L12 7.5Z" fill="#FFFFFF" />
            </svg>
            <span>FakeReview</span>
            <span className="font-normal text-[#64748B]">Detector</span>
          </a>

          <div className="hidden md:flex items-center gap-9">
            <a href="#about" className="text-[#344054] font-medium text-sm hover:text-[#101828] transition-colors">
              About
            </a>
            <a href="#performance" className="text-[#344054] font-medium text-sm hover:text-[#101828] transition-colors">
              Performance
            </a>
            <a href="#dataset" className="text-[#344054] font-medium text-sm hover:text-[#101828] transition-colors">
              Dataset
            </a>
          </div>

          <a
            href="#detector"
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#14264F] hover:bg-[#0B1733] text-white text-sm font-semibold rounded-full transition-all shadow-[0_2px_8px_rgba(20,38,79,0.18)]"
          >
            Try It Out →
          </a>
        </header>

        {/* Hero Section */}
        <section id="about" className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center pt-4 mb-20">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-xs font-semibold mb-6">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
              ML-Powered Detection
            </div>

            <h1 className="text-[52px] sm:text-[60px] font-extrabold text-[#101828] leading-[1.08] tracking-[-0.03em] mb-5">
              Fake Review<br />
              <span className="text-[#14264F]">Detector</span>
            </h1>

            <p className="text-lg text-[#475467] leading-relaxed max-w-lg mb-8">
              Distinguish between Computer-Generated and Human-Written product reviews with high accuracy.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <a
                href="#detector"
                className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#14264F] hover:bg-[#0B1733] text-white font-semibold rounded-full transition-all shadow-[0_4px_14px_rgba(20,38,79,0.22)]"
              >
                Try It Out →
              </a>
              <a
                href="#performance"
                className="inline-flex items-center px-7 py-3.5 bg-white border border-[#D0D5DD] text-[#344054] font-semibold rounded-full hover:bg-[#F8F9FC] transition-all"
              >
                Learn More
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center relative">
            {/* Illustrated Shield in Background */}
            <div className="relative w-full max-w-[460px] h-[360px] flex items-center justify-center">
              <svg
                className="absolute inset-0 w-full h-full text-[#E0EBFF]/70"
                viewBox="0 0 400 360"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M200 20L50 80V180C50 270 110 330 200 350C290 330 350 270 350 180V80L200 20Z"
                  stroke="currentColor"
                  strokeWidth="24"
                  strokeLinejoin="round"
                  className="opacity-40"
                />
              </svg>

              {/* Floating Card 1: Fake */}
              <div className="absolute top-8 left-4 right-8 bg-white/95 backdrop-blur-sm rounded-[16px] p-5 shadow-[0_20px_40px_-10px_rgba(16,24,40,0.12),0_2px_8px_rgba(0,0,0,0.04)] border border-[#E2E8F0] -rotate-2 z-10 transition-transform hover:rotate-0">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#E2E8F0] flex items-center justify-center text-sm text-[#64748B]">
                      &#128100;
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <div className="w-24 h-2 bg-[#E2E8F0] rounded-full"></div>
                      <div className="w-16 h-2 bg-[#F1F5F9] rounded-full"></div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 bg-[#FEE2E2] text-[#EF4444] text-xs font-bold px-3 py-1 rounded-full">
                    <span className="w-3.5 h-3.5 rounded-full bg-[#EF4444] text-white flex items-center justify-center text-[10px]">!</span>
                    Fake
                  </span>
                </div>
                <div className="text-[#F59E0B] text-sm tracking-widest">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
              </div>

              {/* Floating Card 2: Real */}
              <div className="absolute bottom-8 left-10 right-4 bg-white/95 backdrop-blur-sm rounded-[16px] p-5 shadow-[0_20px_40px_-10px_rgba(16,24,40,0.12),0_2px_8px_rgba(0,0,0,0.04)] border border-[#E2E8F0] rotate-2 z-20 transition-transform hover:rotate-0">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#E2E8F0] flex items-center justify-center text-sm text-[#64748B]">
                      &#128100;
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <div className="w-28 h-2 bg-[#E2E8F0] rounded-full"></div>
                      <div className="w-16 h-2 bg-[#F1F5F9] rounded-full"></div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 bg-[#DCFCE7] text-[#16A36A] text-xs font-bold px-3 py-1 rounded-full">
                    <span className="w-3.5 h-3.5 rounded-full bg-[#16A36A] text-white flex items-center justify-center text-[10px]">&#10003;</span>
                    Real
                  </span>
                </div>
                <div className="text-[#F59E0B] text-sm tracking-widest">&#9733;&#9733;&#9733;&#9733;<span className="text-[#CBD5E1]">&#9733;</span></div>
              </div>
            </div>
          </div>
        </section>

        {/* Statistics Bar (Horizontal, 3 Columns) */}
        <section className="bg-[#F3F6FD] border border-[#E2E8F0] rounded-[20px] p-7 md:p-8 grid grid-cols-1 md:grid-cols-3 gap-6 mb-20 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#14264F] shadow-sm">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <ellipse cx="12" cy="5" rx="9" ry="3" />
                <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
                <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
              </svg>
            </div>
            <div>
              <div className="text-[22px] font-extrabold text-[#101828] leading-none mb-1">40,000</div>
              <div className="text-xs text-[#64748B]">Balanced Reviews <span className="opacity-80">(50% CG, 50% OR)</span></div>
            </div>
          </div>

          <div className="flex items-center gap-4 md:border-l md:border-[#E2E8F0] md:pl-6">
            <div className="w-12 h-12 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#14264F] shadow-sm">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="12" cy="12" r="10" />
                <line x1="22" y1="12" x2="18" y2="12" />
                <line x1="6" y1="12" x2="2" y2="12" />
                <line x1="12" y1="6" x2="12" y2="2" />
                <line x1="12" y1="22" x2="12" y2="18" />
              </svg>
            </div>
            <div>
              <div className="text-[22px] font-extrabold text-[#101828] leading-none mb-1">128 Tokens</div>
              <div className="text-xs text-[#64748B]">Max Sequence Length</div>
            </div>
          </div>

          <div className="flex items-center gap-4 md:border-l md:border-[#E2E8F0] md:pl-6">
            <div className="w-12 h-12 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#14264F] shadow-sm">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <line x1="18" y1="20" x2="18" y2="10" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <line x1="6" y1="20" x2="6" y2="14" />
              </svg>
            </div>
            <div>
              <div className="text-[22px] font-extrabold text-[#101828] leading-none mb-1">High Accuracy</div>
              <div className="text-xs text-[#64748B]">Powered by DistilBERT</div>
            </div>
          </div>
        </section>

        {/* Review Analysis Tool (#detector) - 2 Column Card */}
        <section id="detector" className="bg-white border border-[#E2E8F0] rounded-[24px] p-8 md:p-12 shadow-[0_4px_24px_rgba(0,0,0,0.03)] mb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            {/* Left Column */}
            <div className="lg:col-span-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-2.5">
                  <span className="w-5 h-0.5 bg-[#2563EB] rounded"></span>
                  Test a Review
                </div>
                <h2 className="text-3xl font-extrabold text-[#101828] leading-[1.2] mb-3">
                  Check if a review<br />is Fake or Real
                </h2>
                <p className="text-sm text-[#475467] leading-relaxed mb-6">
                  Paste a product review below and let our model analyze it.
                </p>

                {/* Input Mode Pill Switcher */}
                <div className="inline-flex p-1 bg-[#F1F5F9] rounded-xl mb-6 border border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => setInputMode("paste")}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                      inputMode === "paste"
                        ? "bg-white text-[#101828] shadow-sm"
                        : "text-[#64748B] hover:text-[#101828]"
                    }`}
                  >
                    Paste text
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode("upload")}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                      inputMode === "upload"
                        ? "bg-white text-[#101828] shadow-sm"
                        : "text-[#64748B] hover:text-[#101828]"
                    }`}
                  >
                    Upload screenshot (OCR)
                  </button>
                </div>
              </div>

              {/* Sample Review Buttons with Fake & Real Tabs */}
              <div className="pt-2">
                <div className="text-xs font-semibold text-[#64748B] mb-2 uppercase tracking-wide">
                  Or test with a sample:
                </div>

                {/* 2 Tabs: Fake vs Real */}
                <div className="flex items-center gap-1.5 mb-2.5 p-1 bg-[#F1F5F9] rounded-xl border border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => setSampleTab("fake")}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                      sampleTab === "fake"
                        ? "bg-[#FEE2E2] text-[#B91C1C] shadow-sm"
                        : "text-[#64748B] hover:text-[#101828]"
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
                    Fake (5)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSampleTab("real")}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                      sampleTab === "real"
                        ? "bg-[#DCFCE7] text-[#15803D] shadow-sm"
                        : "text-[#64748B] hover:text-[#101828]"
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-[#16A36A]" />
                    Real (5)
                  </button>
                </div>

                {/* 5 Reviews for Selected Tab */}
                <div className="flex flex-col gap-1.5 max-h-[230px] overflow-y-auto pr-1">
                  {(sampleTab === "fake" ? FAKE_SAMPLES : REAL_SAMPLES).map((sample, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setReviewText(sample.text)}
                      className="text-left text-xs px-3.5 py-2 bg-[#F8F9FC] hover:bg-[#EFF4FE] border border-[#E2E8F0] rounded-xl text-[#344054] font-medium transition-all hover:border-[#BFDBFE] flex items-center justify-between group"
                    >
                      <span className="font-semibold text-[#101828] group-hover:text-[#2563EB]">
                        {sample.title}
                      </span>
                      <span className="text-[10px] text-[#64748B] group-hover:text-[#2563EB]">
                        Load →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="lg:col-span-7 flex flex-col justify-between">
              <div>
                {inputMode === "upload" && (
                  <div className="mb-4 p-4 bg-[#F8F9FC] border border-[#E2E8F0] rounded-xl">
                    <div className="flex flex-col sm:flex-row items-center gap-3 mb-3">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/jpg"
                        onChange={handleImageChange}
                        className="text-xs text-[#64748B] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#14264F] file:text-white hover:file:bg-[#0B1733] cursor-pointer"
                      />
                      {selectedFile && (
                        <button
                          type="button"
                          onClick={handleExtractOcr}
                          disabled={isOcrLoading}
                          className="px-4 py-2 bg-white border border-[#D0D5DD] text-[#344054] text-xs font-semibold rounded-lg hover:bg-[#F1F5F9] transition-all disabled:opacity-50"
                        >
                          {isOcrLoading ? "Extracting..." : "Extract Text with EasyOCR"}
                        </button>
                      )}
                    </div>

                    {imagePreview && (
                      <div className="mb-2 max-h-36 overflow-hidden rounded-lg border border-[#E2E8F0]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={imagePreview} alt="Review Preview" className="w-full h-auto object-cover" />
                      </div>
                    )}

                    {ocrError && <div className="text-xs text-[#EF4444] font-medium">{ocrError}</div>}
                  </div>
                )}

                {/* Textarea */}
                <div className="mb-4">
                  <textarea
                    rows={5}
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="Enter a product review here..."
                    className="w-full p-4 border border-[#E2E8F0] rounded-[14px] text-sm text-[#101828] placeholder-[#98A2B3] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-all resize-y"
                  />
                </div>

                {warningMessage && (
                  <div className="mb-4 p-3 bg-[#FEF3F2] border border-[#FECDCA] text-[#B42318] rounded-xl text-xs flex items-center gap-2">
                    <span>&#9888;</span> {warningMessage}
                  </div>
                )}
                {errorMessage && (
                  <div className="mb-4 p-3 bg-[#FEF3F2] border border-[#FECDCA] text-[#B42318] rounded-xl text-xs flex items-center gap-2">
                    <span>&#10060;</span> {errorMessage}
                  </div>
                )}

                {/* Analyze Review Button */}
                <button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={isLoading}
                  className="w-full py-4 bg-[#14264F] hover:bg-[#0B1733] text-white font-semibold text-sm rounded-[14px] transition-all shadow-[0_4px_14px_rgba(20,38,79,0.2)] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                      </svg>
                      Analyzing Review with DistilBERT...
                    </>
                  ) : (
                    "Analyze Review →"
                  )}
                </button>
              </div>

              {/* Dynamic Result State */}
              {prediction && (
                <div className="mt-6 pt-6 border-t border-[#E2E8F0]">
                  <div
                    className={`p-6 rounded-[16px] text-center border-2 ${
                      prediction.verdict === "Fake"
                        ? "bg-[#FEF2F2] border-[#F87171] text-[#991B1B]"
                        : "bg-[#F0FDF4] border-[#4ADE80] text-[#166534]"
                    }`}
                  >
                    <div className="text-3xl font-extrabold tracking-wide mb-1">
                      {prediction.verdict === "Fake" ? "⚠ Computer-Generated (Fake)" : "✓ Human-Written (Real)"}
                    </div>
                    <div className="text-sm font-semibold">Model Confidence: {prediction.confidence.toFixed(1)}%</div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mt-4">
                    <div className="p-3.5 bg-[#F8F9FC] border border-[#E2E8F0] rounded-xl">
                      <div className="flex justify-between items-center text-xs font-semibold mb-1.5 text-[#344054]">
                        <span>Real Probability</span>
                        <span>{prediction.prob_real.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-[#E2E8F0] rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-[#16A36A] h-2 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(Math.max(prediction.prob_real, 0), 100)}%` }}
                        />
                      </div>
                    </div>

                    <div className="p-3.5 bg-[#F8F9FC] border border-[#E2E8F0] rounded-xl">
                      <div className="flex justify-between items-center text-xs font-semibold mb-1.5 text-[#344054]">
                        <span>Fake Probability</span>
                        <span>{prediction.prob_fake.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-[#E2E8F0] rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-[#EF4444] h-2 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(Math.max(prediction.prob_fake, 0), 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 mt-3 text-xs text-[#64748B]">
                    <span>Words: <strong className="text-[#344054]">{prediction.word_count}</strong></span>
                    <span>&bull;</span>
                    <span>Tokens: <strong className="text-[#344054]">{prediction.token_count} / 128 max</strong></span>
                  </div>

                  {prediction.is_truncated && (
                    <div className="mt-3 p-3 bg-[#EFF4FE] border border-[#BFDBFE] text-[#1E40AF] rounded-xl text-xs">
                      Notice: Review exceeds 128 tokens; truncated to the first 128 tokens for classification.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Model Performance Section (#performance) */}
        <section id="performance" className="grid grid-cols-1 md:grid-cols-12 gap-8 mb-20">
          <div className="md:col-span-4 flex flex-col justify-center">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-2.5">
              <span className="w-5 h-0.5 bg-[#2563EB] rounded"></span>
              Model Performance
            </div>
            <h2 className="text-3xl font-extrabold text-[#101828] leading-[1.2] mb-3">
              State-of-the-Art Accuracy
            </h2>
            <p className="text-sm text-[#475467] leading-relaxed mb-6">
              Our DistilBERT model achieves approximately 96.9% test accuracy, outperforming traditional approaches.
            </p>
            <div>
              <a
                href="#detector"
                className="inline-flex items-center gap-1.5 px-6 py-2.5 bg-[#14264F] hover:bg-[#0B1733] text-white text-xs font-semibold rounded-full transition-all"
              >
                View Details →
              </a>
            </div>
          </div>

          <div className="md:col-span-4 bg-white border border-[#E2E8F0] rounded-[20px] p-7 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center text-[#2563EB]">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="4" y="4" width="16" height="16" rx="2" ry="2" />
                    <rect x="9" y="9" width="6" height="6" />
                    <line x1="9" y1="1" x2="9" y2="4" />
                    <line x1="15" y1="1" x2="15" y2="4" />
                    <line x1="9" y1="20" x2="9" y2="23" />
                    <line x1="15" y1="20" x2="15" y2="23" />
                    <line x1="20" y1="9" x2="23" y2="9" />
                    <line x1="20" y1="14" x2="23" y2="14" />
                  </svg>
                </div>
                <span className="text-sm font-bold text-[#101828]">DistilBERT (Fine-Tuned)</span>
              </div>
              <div className="text-[38px] font-extrabold text-[#101828] leading-none mb-1">~96.9%</div>
              <div className="text-xs text-[#64748B] mb-6">Test Accuracy</div>
            </div>

            {/* Blue sparkline with gradient fill */}
            <svg width="100%" height="52" viewBox="0 0 240 52" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M0 45C35 44 65 30 100 32C140 34 180 12 240 4"
                stroke="#2563EB"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx="238" cy="4" r="4" fill="#14264F" stroke="#FFFFFF" strokeWidth="2" />
            </svg>
          </div>

          <div className="md:col-span-4 bg-white border border-[#E2E8F0] rounded-[20px] p-7 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-[#475467]">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                </div>
                <span className="text-sm font-bold text-[#101828]">TF-IDF + Logistic Regression</span>
              </div>
              <div className="text-[38px] font-extrabold text-[#101828] leading-none mb-1">~93.6%</div>
              <div className="text-xs text-[#64748B] mb-6">Test Accuracy</div>
            </div>

            {/* Muted sparkline */}
            <svg width="100%" height="52" viewBox="0 0 240 52" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M0 42C50 40 90 32 140 26C190 22 210 18 240 14"
                stroke="#94A3B8"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="238" cy="14" r="4" fill="#475467" stroke="#FFFFFF" strokeWidth="2" />
            </svg>
          </div>
        </section>

        {/* Dataset & Scope Section (#dataset) */}
        <section id="dataset" className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-20">
          <div className="bg-[#F8F9FC] border border-[#E2E8F0] rounded-[22px] p-8 md:p-9 shadow-sm">
            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-10 h-10 rounded-full bg-[#14264F] text-white flex items-center justify-center shadow-sm">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <polygon points="12 2 2 7 12 12 22 7 12 2" />
                  <polyline points="2 17 12 22 22 17" />
                  <polyline points="2 12 12 17 22 12" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-[#101828]">Dataset & Training</h3>
            </div>
            <ul className="space-y-3 text-sm text-[#344054]">
              <li className="flex items-center gap-3">
                <span className="w-4 h-4 rounded-full bg-[#14264F] text-white text-[10px] flex items-center justify-center font-bold flex-shrink-0">
                  &#10003;
                </span>
                Source: Kaggle Fake Reviews Dataset
              </li>
              <li className="flex items-center gap-3">
                <span className="w-4 h-4 rounded-full bg-[#14264F] text-white text-[10px] flex items-center justify-center font-bold flex-shrink-0">
                  &#10003;
                </span>
                Size: 40,000 balanced reviews (50% CG, 50% OR)
              </li>
              <li className="flex items-center gap-3">
                <span className="w-4 h-4 rounded-full bg-[#14264F] text-white text-[10px] flex items-center justify-center font-bold flex-shrink-0">
                  &#10003;
                </span>
                Max Sequence Length: 128 tokens
              </li>
            </ul>
          </div>

          <div className="bg-[#F8F9FC] border border-[#E2E8F0] rounded-[22px] p-8 md:p-9 shadow-sm">
            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-10 h-10 rounded-full bg-[#14264F] text-white flex items-center justify-center shadow-sm">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-[#101828]">Limitations & Scope</h3>
            </div>
            <p className="text-sm text-[#475467] leading-relaxed">
              The model was trained to detect synthetic text patterns present in the Kaggle benchmark dataset (e.g., early computer-generated reviews). It may not detect newer LLM styles or incentivized human fake reviews. Confidence scores represent calibrated model probabilities.
            </p>
          </div>
        </section>

        {/* Minimal Dark Footer */}
        <footer className="bg-[#111820] text-[#94A3B8] rounded-[20px] px-10 py-8 flex flex-col md:flex-row items-center justify-between gap-4 text-sm shadow-md">
          <a href="#" className="flex items-center gap-2.5 text-white font-extrabold text-lg no-underline">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L3 7V12C3 17.52 6.84 22.74 12 24C17.16 22.74 21 17.52 21 12V7L12 2Z" fill="#FFFFFF" />
              <path d="M12 7.5L13.39 10.31L16.5 10.76L14.25 12.95L14.78 16.04L12 14.58L9.22 16.04L9.75 12.95L7.5 10.76L10.61 10.31L12 7.5Z" fill="#111820" />
            </svg>
            FakeReview <span className="font-medium text-[#94A3B8]">Detector</span>
          </a>
          <div className="text-xs md:text-sm text-[#94A3B8]">Smarter Review Analysis. More Trust Online.</div>
        </footer>
      </div>
    </div>
  );
}
