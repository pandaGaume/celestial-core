import { defineConfig } from "tsup";
export default defineConfig({
    entry: ["src/index.ts", "src/catalog.ts", "src/mechanics.ts", "src/observers.ts", "src/stellar.ts"],
    format: ["esm"],
    target: "es2022",
    dts: true,
    sourcemap: true,
    splitting: true,
    clean: true,
});
