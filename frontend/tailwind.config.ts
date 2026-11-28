import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#FFFFFF",
        surface: "#F8F9FC",
        primary: "#14264F",
        secondary: "#64748B",
        textMain: "#101828",
        borderBase: "#E2E8F0",
        success: "#16A36A",
        danger: "#EF4444",
        accent: "#2563EB",
      },
      borderRadius: {
        card: "16px",
        btn: "14px",
        input: "10px",
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
