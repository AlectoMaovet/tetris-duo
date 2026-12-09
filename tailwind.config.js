/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["Bricolage Grotesque Variable", "sans-serif"],
        mono: ["IBM Plex Mono", "monospace"],
        body: ["IBM Plex Sans", "sans-serif"]
      }
    },
  },
  plugins: [],
}

