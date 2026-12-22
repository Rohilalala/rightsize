import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, test } from "vitest";

// What the report page sends to the browser must not carry zod or server
// code. Starting from the route's files, this finds every "use client"
// module the page reaches, then walks each one's value imports (following
// `@/` and relative paths; `import type` and `export type` are skipped; a
// "use server" module is a stop, not a failure) and fails on any that
// resolves to a forbidden module.

const ROOT = process.cwd();
const SRC = join(ROOT, "src");
const ROUTE = join(SRC, "app/r/[id]");

// Leaf modules under components/form/ that a client file on this page may
// import. None today: the lead form uses components/formParts.tsx instead.
const FORM_LEAVES: string[] = [];

type Edge = { from: string; spec: string; file: string | null };

function resolve(spec: string, from: string): string | null {
  const base = spec.startsWith("@/")
    ? join(SRC, spec.slice(2))
    : spec.startsWith(".")
      ? join(dirname(from), spec)
      : null;
  if (!base) return null; // a package
  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, "index.ts"),
    join(base, "index.tsx"),
  ])
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  throw new Error(`cannot resolve ${spec} from ${relative(ROOT, from)}`);
}

const parsed = new Map<string, ts.SourceFile>();
function source(file: string): ts.SourceFile {
  let sf = parsed.get(file);
  if (!sf) {
    sf = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    parsed.set(file, sf);
  }
  return sf;
}

function directive(file: string): string | null {
  if (!/\.(ts|tsx)$/.test(file)) return null;
  const first = source(file).statements[0];
  return first &&
    ts.isExpressionStatement(first) &&
    ts.isStringLiteral(first.expression)
    ? first.expression.text
    : null;
}

// Every value import of a module: import (not `import type`, and not one
// whose every name is `type`), bare `import "x"`, `export … from` (not
// `export type`), and `import("x")`.
function valueImports(file: string): Edge[] {
  if (!/\.(ts|tsx)$/.test(file)) return [];
  const edges: Edge[] = [];
  const add = (spec: string) =>
    edges.push({ from: file, spec, file: resolve(spec, file) });
  const visit = (node: ts.Node) => {
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const clause = node.importClause;
      const typeOnly =
        clause?.isTypeOnly ||
        (clause &&
          !clause.name &&
          clause.namedBindings &&
          ts.isNamedImports(clause.namedBindings) &&
          clause.namedBindings.elements.length > 0 &&
          clause.namedBindings.elements.every((e) => e.isTypeOnly));
      if (!typeOnly) add(node.moduleSpecifier.text);
    } else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      !node.isTypeOnly
    ) {
      add(node.moduleSpecifier.text);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      add(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source(file));
  return edges;
}

// The "use client" modules the route reaches through server modules.
function clientRoots(): string[] {
  const starts = readdirSync(ROUTE)
    .filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes(".test."))
    .map((f) => join(ROUTE, f));
  const seen = new Set<string>();
  const clients = new Set<string>();
  const queue = [...starts];
  while (queue.length) {
    const file = queue.shift() as string;
    if (seen.has(file)) continue;
    seen.add(file);
    const kind = directive(file);
    if (kind === "use client") {
      clients.add(file);
      continue;
    }
    if (kind === "use server") continue;
    for (const e of valueImports(file)) if (e.file) queue.push(e.file);
  }
  return [...clients].sort();
}

const under = (file: string, dir: string) =>
  file.startsWith(`${join(SRC, dir)}/`);

function forbidden(e: Edge): string | null {
  if (e.spec === "zod" || e.spec.startsWith("zod/")) return "zod";
  if (!e.file) return null;
  if (e.file.startsWith(join(SRC, "schema/workload.")))
    return "the workload schema";
  if (
    under(e.file, "components/form") &&
    !FORM_LEAVES.includes(relative(SRC, e.file))
  )
    return "the workload form";
  if (under(e.file, "engine")) return "the engine";
  if (under(e.file, "data")) return "the price data";
  if (under(e.file, "server")) return "server code";
  return null;
}

// Every forbidden value import reachable from the page's client modules.
export function violations(): { roots: string[]; found: string[] } {
  const roots = clientRoots();
  const found: string[] = [];
  const seen = new Set<string>();
  const queue = [...roots];
  while (queue.length) {
    const file = queue.shift() as string;
    if (seen.has(file)) continue;
    seen.add(file);
    if (directive(file) === "use server") continue; // a Server Action reference
    for (const e of valueImports(file)) {
      const why = forbidden(e);
      if (why)
        found.push(`${relative(ROOT, e.from)} imports ${e.spec} (${why})`);
      else if (e.file) queue.push(e.file);
    }
  }
  return { roots: roots.map((r) => relative(ROOT, r)), found };
}

describe("what the report page sends to the browser", () => {
  const { roots, found } = violations();

  test("the walk finds the page's client modules", () => {
    expect(roots).toEqual(
      expect.arrayContaining([
        "src/app/r/[id]/error.tsx",
        "src/components/RiseIn.tsx",
        "src/components/reactbits/MagicBento.tsx",
        "src/components/report/CostRibbon.tsx",
        "src/components/report/LeadForm.tsx",
        "src/components/share/CopyLink.tsx",
      ]),
    );
  });

  test("no client module on the page reaches zod, the schema, the workload form, the engine, the data or server code", () => {
    expect(found).toEqual([]);
  });
});
