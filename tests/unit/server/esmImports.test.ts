import { readFileSync, existsSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Vercel runs api/rpc.ts as native Node ESM, which needs file extensions on relative imports.
 * An extensionless one makes the function fail to load (FUNCTION_INVOCATION_FAILED).
 */
describe("the Vercel function's imports", () => {
  it("every relative import reachable from api/rpc.ts ends in .js", () => {
    const re = /(?:from\s*|import\s*\(\s*|import\s+)["'](\.{1,2}\/[^"']+)["']/g;
    const seen = new Set<string>();
    const bad: string[] = [];
    const todo = ["api/rpc.ts"];
    while (todo.length) {
      const file = todo.pop()!;
      if (seen.has(file)) continue;
      seen.add(file);
      for (const [, spec] of readFileSync(file, "utf8").matchAll(re)) {
        if (!spec!.endsWith(".js")) bad.push(`${file}: ${spec}`);
        const target = normalize(join(dirname(file), spec!.replace(/\.js$/, ".ts")));
        if (existsSync(target)) todo.push(target);
      }
    }
    expect(seen.size).toBeGreaterThan(10);
    expect(bad).toEqual([]);
  });
});
