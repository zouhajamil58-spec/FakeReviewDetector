import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FakeReview Detector - ML-Powered Review Authenticity Detection",
  description:
    "Distinguish between Computer-Generated and Human-Written product reviews with high accuracy using fine-tuned DistilBERT.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-white text-[#101828] selection:bg-[#2563EB]/20 selection:text-[#14264F]">
        {children}
      </body>
    </html>
  );
}
