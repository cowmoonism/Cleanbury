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
    files: ["**/*.mjs", "assets/main.js"],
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
          "AbortSignal",
        ].map((name) => [name, "readonly"]),
      ),
    },
  },
];
