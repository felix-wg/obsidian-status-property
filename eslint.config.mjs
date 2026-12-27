export default [
  { ignores: ["main.js", "node_modules/", ".test-build/"] },
  {
    files: ["**/*.mjs"],
    languageOptions: { globals: { process: "readonly" } },
    rules: {
      "no-undef": "error",
      "no-unused-vars": "error",
      eqeqeq: "error",
    },
  },
];
