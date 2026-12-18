import js from "@eslint/js";
export default [
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "public/**",
      ".local/**",
      "test-results/**",
    ],
  },
  {
    files: [
      "**/*.mjs",
      "assets/main.js",
      "assets/website.js",
      "assets/website-attribution.js",
    ],
    ...js.configs.recommended,
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: Object.fromEntries(
        [
          "process",
          "console",
          "Buffer",
          "URL",
          "Request",
          "Response",
          "Headers",
          "setTimeout",
          "clearTimeout",
          "fetch",
          "document",
          "FormData",
          "location",
          "Option",
          "URLSearchParams",
          "crypto",
          "AbortSignal",
          "window",
          "ResizeObserver",
          "requestAnimationFrame",
          "cancelAnimationFrame",
          "TextEncoder",
          "Event",
        ].map((name) => [name, "readonly"]),
      ),
    },
  },
];
