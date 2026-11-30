/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brinjal: {
          50: "#FAF5FE",
          100: "#EDE9FE",
          500: "#8B5CF6",
          700: "#6D28D9",
          800: "#5B21B6",
        },
      },
    },
  },
  plugins: [],
};
