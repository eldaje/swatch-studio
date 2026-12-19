import { defineConfig } from "@playwright/test";
import { readFileSync } from "node:fs";
const custom = JSON.parse(
  readFileSync(new URL("./src/configs/client.json", import.meta.url), "utf8"),
);
const baseURL = "http://127.0.0.1:4173";
const phone = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
};
// Exercise both the saved classic inspector and the first-run phone experience.
const project = JSON.stringify(custom)
  .split("")
  .reduce((hash, c) => (Math.imul(hash, 31) + c.charCodeAt(0)) | 0, 0);
export default defineConfig({
  testMatch: "**/*.spec.ts",
  workers: 1,
  use: { baseURL, launchOptions: { executablePath: process.env.CHROME } },
  projects: [
    {
      name: "desktop",
      testIgnore: "**/phone-first.spec.ts",
      use: { viewport: { width: 1440, height: 960 } },
    },
    {
      name: "phone",
      testIgnore: "**/phone-first.spec.ts",
      use: {
        ...phone,
        storageState: {
          cookies: [],
          origins: [
            {
              origin: baseURL,
              localStorage: [
                {
                  name: "swatch.v1.production." + project + ".theme",
                  value: JSON.stringify({
                    skin: "chron",
                    prefs: { fullStart: false },
                  }),
                },
              ],
            },
          ],
        },
      },
    },
    { name: "phone-first", testMatch: "**/phone-first.spec.ts", use: phone },
  ],
  webServer: { command: "npx vite preview --host 127.0.0.1", url: baseURL },
});
