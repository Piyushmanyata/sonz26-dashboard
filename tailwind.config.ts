import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#0a0a0b",       // page background
          surface: "#131315",       // card surface
          raised:  "#191a1c",       // raised element
          line:    "#26262a",       // hairline
          divider: "#1c1c1f",       // softer divider
        },
        paper: {
          DEFAULT: "#e8e4dc",       // primary text (warm off-white)
          mute:    "#9a948a",       // secondary text
          dim:     "#5a564f",       // tertiary text
          faint:   "#3a3631",       // disabled
        },
        signal: {
          green: "#7d9b6a",         // muted sage
          red:   "#b8615b",         // muted brick
          amber: "#c9a957",         // ochre accent
          blue:  "#6e8aa3",         // cool slate
        },
      },
      fontFamily: {
        display: ["Fraunces", "Georgia", "serif"],
        sans: ["'Inter Tight'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      letterSpacing: {
        tightest: "-0.04em",
      },
    },
  },
  plugins: [],
};
export default config;
