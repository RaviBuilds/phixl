// tests/lab-no-network.test.ts
// ----------------------------------------------------------------------------
// The Photo Lab promises that a photo never leaves the visitor's device. This
// test enforces that promise structurally: no file under lib/lab or
// components/lab may reference a network API, a server action, or the
// server-side Supabase/Replicate clients.
// ----------------------------------------------------------------------------
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const roots = ["lib/lab", "components/lab"].map((r) => path.join(process.cwd(), r));

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

const FORBIDDEN: [RegExp, string][] = [
  [/\bfetch\s*\(/, "fetch()"],
  [/XMLHttpRequest/, "XMLHttpRequest"],
  [/\bWebSocket\b/, "WebSocket"],
  [/\bEventSource\b/, "EventSource"],
  [/sendBeacon/, "navigator.sendBeacon"],
  [/\bimportScripts\b/, "importScripts"],
  [/["']use server["']/, "a server action"],
  [/@supabase\//, "a Supabase client"],
  [/utils\/supabase/, "a Supabase client"],
  [/\breplicate\b/i, "Replicate"],
  [/@\/actions\//, "a server action import"],
  [/https?:\/\//, "an absolute URL"],
];

test("Photo Lab code contains no network or server access", () => {
  const all = roots.flatMap(files).filter((f) => /\.(ts|tsx)$/.test(f));
  assert.ok(all.length >= 5, "expected the Lab source files to be found");

  for (const file of all) {
    // Strip comments so documentation can still mention these words.
    const code = readFileSync(file, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:])\/\/.*$/gm, "$1");
    for (const [pattern, name] of FORBIDDEN) {
      assert.ok(!pattern.test(code), `${path.relative(process.cwd(), file)} uses ${name}`);
    }
  }
});

test("the only allowed side effects are local: IndexedDB handoff and a Web Worker", () => {
  const handoff = readFileSync(path.join(process.cwd(), "lib/lab/handoff.ts"), "utf8");
  assert.match(handoff, /indexedDB\.open/);
  const engine = readFileSync(path.join(process.cwd(), "lib/lab/engine.ts"), "utf8");
  assert.match(engine, /new Worker\(new URL\("\.\/worker\.ts"/);
});
