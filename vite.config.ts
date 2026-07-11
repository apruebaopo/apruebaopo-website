import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "path";

export default defineConfig({
  plugins: [tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        exam: resolve(__dirname, "exam.html"),
        privacidad: resolve(__dirname, "privacidad.html"),
        "aviso-legal": resolve(__dirname, "aviso-legal.html"),
      },
    },
  },
});
