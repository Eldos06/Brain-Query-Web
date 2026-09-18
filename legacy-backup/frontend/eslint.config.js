export default [
  {
    files: ["src/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { document: "readonly", fetch: "readonly", localStorage: "readonly", window: "readonly", WebSocket: "readonly", FormData: "readonly", URL: "readonly", history: "readonly" },
    },
  },
];
