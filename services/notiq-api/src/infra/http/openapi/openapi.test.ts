import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import type { Express } from "express";
import type { oas31 } from "openapi3-ts";
import { API_BASE_PATH, openApiDocument } from "./openapi";

const METHODS = ["get", "post", "put", "patch", "delete"] as const;
type Method = (typeof METHODS)[number];

interface Operation {
  method: Method;
  /** Path as documented, relative to API_BASE_PATH, e.g. `/subscribers/{id}`. */
  path: string;
  secured: boolean;
}

const operations: Operation[] = Object.entries(
  openApiDocument.paths ?? {},
).flatMap(([path, item]) =>
  METHODS.flatMap((method) => {
    const op = (item as oas31.PathItemObject)[method];
    if (!op) return [];
    // An operation's own `security` overrides the document default.
    const security = op.security ?? openApiDocument.security ?? [];
    return [{ method, path, secured: security.length > 0 }];
  }),
);

// Minimal views of Express 5 router internals, enough to list the routes.
interface Layer {
  matchers: ((path: string) => { path: string } | false)[];
  route?: { path: string; methods: Record<string, boolean> };
  handle: { stack?: Layer[] };
}

/** True when `layer` is mounted exactly at `prefix`. */
function mountedAt(layer: Layer, prefix: string): boolean {
  const match = layer.matchers[0]?.(prefix);
  return !!match && match.path === prefix;
}

const toOpenApiPath = (expressPath: string) =>
  expressPath.replace(/:(\w+)/g, "{$1}").replace(/\/$/, "");

let app: Express;
let server: Server;
let baseUrl: string;

beforeAll(async () => {
  process.env.JWT_SECRET ??= "test-secret-".padEnd(32, "x");
  ({ app } = await import("../server"));
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("no port");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(() => {
  server?.close();
});

describe("OpenAPI document", () => {
  it("gives every operation a unique operationId", () => {
    const ids = Object.values(openApiDocument.paths ?? {}).flatMap((item) =>
      METHODS.map((m) => (item as oas31.PathItemObject)[m]?.operationId).filter(
        Boolean,
      ),
    );
    expect(ids).toHaveLength(operations.length);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("resolves every $ref", () => {
    const refs = JSON.stringify(openApiDocument).matchAll(
      /"\$ref":"#\/components\/(\w+)\/([^"]+)"/g,
    );
    const components = openApiDocument.components as Record<
      string,
      Record<string, unknown>
    >;
    for (const [, section, name] of refs) {
      expect(components[section as string]?.[name as string]).toBeDefined();
    }
  });

  it("documents every route the API serves", () => {
    const root = (app as unknown as { router: { stack: Layer[] } }).router;
    const api = root.stack.find(
      (l) => l.handle.stack && mountedAt(l, API_BASE_PATH),
    );
    expect(api).toBeDefined();

    const undocumented: string[] = [];
    for (const mount of api?.handle.stack ?? []) {
      for (const leaf of mount.handle.stack ?? []) {
        if (!leaf.route) continue;
        const suffix = toOpenApiPath(leaf.route.path);
        for (const method of Object.keys(leaf.route.methods)) {
          const found = operations.some(
            (op) =>
              op.method === method &&
              op.path.endsWith(suffix) &&
              mountedAt(
                mount,
                op.path.slice(0, op.path.length - suffix.length),
              ),
          );
          if (!found) {
            undocumented.push(`${method.toUpperCase()} ...${leaf.route.path}`);
          }
        }
      }
    }
    expect(undocumented).toEqual([]);
  });

  // Requests carry no token and an empty body, so they are answered by the
  // auth middleware or the validator before anything touches the database.
  it.each(operations.map((op) => [`${op.method} ${op.path}`, op] as const))(
    "%s is served and its security matches",
    async (_, op) => {
      const path = op.path.replace(
        /\{\w+\}/g,
        "00000000-0000-4000-8000-000000000000",
      );
      const res = await fetch(`${baseUrl}${API_BASE_PATH}${path}`, {
        method: op.method.toUpperCase(),
        headers: { "content-type": "application/json" },
        body: op.method === "get" ? undefined : "{}",
      });
      const body = (await res.json().catch(() => ({}))) as { code?: string };

      expect(body.code).not.toBe("ROUTE_NOT_FOUND");
      if (op.secured) {
        expect(res.status).toBe(401);
      } else {
        expect(res.status).not.toBe(401);
      }
    },
  );
});

describe("docs routes", () => {
  it("serves the document as JSON", async () => {
    const res = await fetch(`${baseUrl}/openapi.json`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(
      JSON.parse(JSON.stringify(openApiDocument)),
    );
  });

  it("serves Swagger UI", async () => {
    const res = await fetch(`${baseUrl}/docs/`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("swagger-ui");
  });
});
