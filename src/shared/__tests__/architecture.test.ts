import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_ROOT = path.resolve(process.cwd(), 'src');
const FEATURES_ROOT = path.join(SRC_ROOT, 'features');

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkTsFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function extractImports(content: string): string[] {
  const out: string[] = [];
  const re = /(?:from|import\s*\(|vi\.(?:mock|doMock|importActual)\s*\()\s*['"]([^'"]+)['"]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content))) {
    out.push(m[1]);
  }
  return out;
}

function toPosixRel(absPath: string): string {
  return path.relative(SRC_ROOT, absPath).replace(/\\/g, '/');
}

const ALL_SRC_FILES = walkTsFiles(SRC_ROOT).filter(
  (f) => !toPosixRel(f).endsWith('architecture.test.ts')
);
const FEATURE_NAMES = fs
  .readdirSync(FEATURES_ROOT, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name);

const ALLOWED_FEATURE_SUB_BARRELS = new Set(['engine', 'types', 'three']);

describe('Modular architecture guardrails', () => {
  it('ensures every feature folder exposes a root index.ts barrel', () => {
    const missing = FEATURE_NAMES.filter(
      (feat) => !fs.existsSync(path.join(FEATURES_ROOT, feat, 'index.ts'))
    );
    expect(missing).toEqual([]);
  });

  it('forbids legacy flat directories and imports pointing to them', () => {
    const legacyDirs = ['components', 'lib', 'types', 'config'].filter((d) =>
      fs.existsSync(path.join(SRC_ROOT, d))
    );
    expect(legacyDirs).toEqual([]);

    const violations: string[] = [];
    for (const file of ALL_SRC_FILES) {
      const rel = toPosixRel(file);
      const specs = extractImports(fs.readFileSync(file, 'utf8'));
      for (const spec of specs) {
        if (
          /^@\/(lib|components|types|config)(\/|$)/.test(spec)
        ) {
          violations.push(`${rel} -> ${spec}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('keeps src/shared/ leaf-only (never imports features, store, or app)', () => {
    const violations: string[] = [];
    for (const file of ALL_SRC_FILES) {
      const rel = toPosixRel(file);
      if (!rel.startsWith('shared/') || rel.includes('__tests__/')) continue;
      for (const spec of extractImports(fs.readFileSync(file, 'utf8'))) {
        if (/^@\/(features|store|app)(\/|$)/.test(spec)) {
          violations.push(`${rel} -> ${spec}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('enforces public barrel imports across feature boundaries', () => {
    const violations: string[] = [];
    for (const file of ALL_SRC_FILES) {
      const rel = toPosixRel(file);
      const selfMatch = rel.match(/^features\/([^/]+)\//);
      const selfFeature = selfMatch?.[1] ?? null;

      for (const spec of extractImports(fs.readFileSync(file, 'utf8'))) {
        const m = spec.match(/^@\/features\/([^/]+)(?:\/(.+))?$/);
        if (!m) continue;
        const [, targetFeature, subpath] = m;
        if (targetFeature === selfFeature) continue; // checked separately
        if (subpath && !ALLOWED_FEATURE_SUB_BARRELS.has(subpath)) {
          violations.push(`${rel} -> ${spec}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids self-barrel imports inside a feature (use relative imports internally)', () => {
    const violations: string[] = [];
    for (const file of ALL_SRC_FILES) {
      const rel = toPosixRel(file);
      const selfMatch = rel.match(/^features\/([^/]+)\//);
      if (!selfMatch) continue;
      const selfFeature = selfMatch[1];

      for (const spec of extractImports(fs.readFileSync(file, 'utf8'))) {
        if (
          spec === `@/features/${selfFeature}` ||
          spec.startsWith(`@/features/${selfFeature}/`)
        ) {
          violations.push(`${rel} -> ${spec}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('keeps store and feature engines free of UI barrel and circular store imports', () => {
    const violations: string[] = [];
    for (const file of ALL_SRC_FILES) {
      const rel = toPosixRel(file);
      const isStore = rel.startsWith('store/') && !rel.includes('__tests__/');
      const isEngineOrTypes = /^features\/[^/]+\/(engine|types)\//.test(rel);
      if (!isStore && !isEngineOrTypes) continue;

      for (const spec of extractImports(fs.readFileSync(file, 'utf8'))) {
        // Store and pure engines must never import a full UI barrel `@/features/<x>`
        if (/^@\/features\/[^/]+$/.test(spec)) {
          violations.push(`UI barrel in non-UI: ${rel} -> ${spec}`);
        }
        // Pure engines and types must never import `@/store`
        if (isEngineOrTypes && /^@\/store(\/|$)/.test(spec)) {
          violations.push(`Store import in engine/types: ${rel} -> ${spec}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
