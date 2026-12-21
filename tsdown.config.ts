import { defineConfig } from "tsdown";

export default defineConfig({
    entry: ["src/**/*.mts", "!*/**/*.test.mts"],
    dts: true,
    sourcemap: true,
    clean: true,
    format: ["cjs", "esm"],
    target: false,
});
