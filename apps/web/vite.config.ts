import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import framework from "@vitejs/plugin-react";
import tailwindcss from "tailwindcss";

const stylesheet = "virtual:tailwind.css";
const stylesheetId = "\0" + stylesheet;
const content = fileURLToPath(new URL("./", import.meta.url)).replaceAll("\\", "/");
const { version, releaseDate }: { version: string; releaseDate: string } = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
);
const [major, minor] = version.split(".");
const [year, month, day] = releaseDate.split("-");
const webVersion = `${major}.${minor}.${month}${day}${year}`;

export default defineConfig({
  optimizeDeps: { include: ["mediabunny", "@mediabunny/aac-encoder"], exclude: ["@ffmpeg/ffmpeg", "@ffmpeg/core"] },
  define: { __WEB_VERSION__: JSON.stringify(webVersion) },
  plugins: [
    framework(),
    {
      name: "tailwind-stylesheet",
      resolveId(id) {
        return id === stylesheet ? stylesheetId : undefined;
      },
      load(id) {
        return id === stylesheetId ? "@tailwind utilities;" : undefined;
      },
    },
  ],
  css: {
    postcss: {
      plugins: [
        tailwindcss({
          content: [content + "index.html", content + "src/**/*.{ts,tsx}"],
          theme: {
            screens: {
              from1550: { raw: "(min-width: 1550px)" },
              from1600: { raw: "(min-width: 1600px)" },
              until1250: { raw: "(max-width: 1250px)" },
              until1100: { raw: "(max-width: 1100px)" },
              until1000: { raw: "(max-width: 1000px)" },
              until980: { raw: "(max-width: 980px)" },
              until800: { raw: "(max-width: 800px)" },
              until720: { raw: "(max-width: 720px)" },
              until600: { raw: "(max-width: 600px)" },
              until480: { raw: "(max-width: 480px)" },
              until380: { raw: "(max-width: 380px)" },
            },
            extend: {
              animation: {
                "uploads-spin": "uploads-spin .75s linear infinite",
                "uploads-appear": "uploads-appear .25s ease-out both",
                "uploads-confirm": "uploads-confirm 3s cubic-bezier(.77, 0, .175, 1) both",
              },
              keyframes: {
                "uploads-spin": { to: { transform: "rotate(360deg)" } },
                "uploads-appear": {
                  from: { opacity: "0", transform: "translateY(5px)" },
                  to: { opacity: "1", transform: "translateY(0)" },
                },
                "uploads-confirm": {
                  from: { opacity: "0", transform: "translateY(10px) scale(.8)" },
                  "20%, 75%": { opacity: "1", transform: "translateY(0) scale(1)" },
                  to: { opacity: "0", transform: "translateY(-10px) scale(.95)" },
                },
              },
            },
          },
        }),
      ],
    },
  },
  server: { host: "0.0.0.0" },
});
