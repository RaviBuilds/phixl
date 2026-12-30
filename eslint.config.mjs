// eslint.config.mjs
// ----------------------------------------------------------------------------
// eslint-config-next 16 ships native flat configs, so the FlatCompat bridge
// that previously wrapped "next/core-web-vitals" + "next/typescript" is no
// longer needed. (That bridge crashed with "Converting circular structure to
// JSON" under ESLint 9.39, which meant `npm run lint` could not run at all.)
// ----------------------------------------------------------------------------
import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const eslintConfig = [
  {
    ignores: [".next/**", "node_modules/**", "next-env.d.ts"],
  },
  ...coreWebVitals,
  ...typescript,
];

export default eslintConfig;
