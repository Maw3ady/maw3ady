import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: "#ba3531",
          50: "#fdf2f1",
          100: "#fbe1df",
          200: "#f5b5b1",
          300: "#ee8983",
          400: "#d05a55",
          500: "#ba3531",
          600: "#9c2925",
          700: "#7d201d",
          foreground: "#ffffff",
        },
        background: "#ffffff",
        border: "#e5e5e5",
        foreground: "#1a1a1a",
        primary: {
          DEFAULT: "#204a43",
          50: "#f0f4f3",
          100: "#d6e0dd",
          200: "#adc1bb",
          300: "#84a299",
          400: "#5a8378",
          500: "#3a6359",
          600: "#2d5048",
          700: "#204a43",
          800: "#1a3c37",
          900: "#13302c",
          foreground: "#ffffff",
        },
        secondary: {
          DEFAULT: "#76957e",
          50: "#f4f7f5",
          100: "#dee7e1",
          200: "#bdcfc4",
          300: "#9bb7a7",
          400: "#76957e",
          500: "#5d7964",
          600: "#4a6151",
          700: "#3d5042",
          foreground: "#ffffff",
        },
        warm: {
          DEFAULT: "#e0ab93",
          50: "#fdf8f5",
          100: "#fbeee5",
          200: "#f4d4c2",
          300: "#ecbaa0",
          400: "#e0ab93",
          500: "#ce8c6e",
          600: "#a86e54",
          700: "#7d5240",
          foreground: "#1a1a1a",
        },
      },
    },
  },
  plugins: [],
};

export default config;
