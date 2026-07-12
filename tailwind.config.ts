import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { navy: "#142c3f", teal: "#087e75", mist: "#f3f7f6", ink: "#17212b" } } },
  plugins: [],
} satisfies Config;
