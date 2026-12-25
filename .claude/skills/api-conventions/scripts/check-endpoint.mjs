#!/usr/bin/env node
// Checks one RRC endpoint against the api-conventions rules that a script can verify.
// Usage: node check-endpoint.mjs <METHOD> <path>     e.g. GET /reservations/:reservationId
// Prints one line per problem; exit code 1 if any. Regex-based, so it covers the mechanical
// rules only. Message wording and "another diner's resource" still need a human read.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [methodArg, path] = process.argv.slice(2);
if (!methodArg || !path) {
  console.error('Usage: node check-endpoint.mjs <METHOD> <path>');
  process.exit(2);
}
const method = methodArg.toUpperCase();
// WAZA_WORKSPACE_DIR lets the eval point the check at the agent's workspace.
const root = process.env.WAZA_WORKSPACE_DIR ?? join(import.meta.dirname, '..', '..', '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const problems = [];
const fail = (msg) => problems.push(msg);

// Find the router file that registers this route, and slice out its handler.
let found;
for (const svc of readdirSync(join(root, 'services'))) {
  const dir = `services/${svc}/src/routes`;
  if (!existsSync(join(root, dir))) continue;
  for (const f of readdirSync(join(root, dir)).filter((n) => n.endsWith('.routes.ts'))) {
    const src = read(`${dir}/${f}`);
    const start = src.indexOf(`router.${method.toLowerCase()}('${path}'`);
    if (start < 0) continue;
    const rest = src.slice(start + 1);
    const next = rest.search(/\n\s*router\.\w+\(|\n\s*return router/);
    found = {
      svc,
      file: `${dir}/${f}`,
      resource: f.replace('.routes.ts', ''),
      src,
      block: src.slice(start, next < 0 ? undefined : start + 1 + next),
    };
  }
}
if (!found) {
  console.error(
    `FAIL no router registers ${method} ${path} with its full path in services/*/src/routes/*.routes.ts`,
  );
  process.exit(1);
}
const { svc, file, resource, src, block } = found;

// Every new endpoint needs a schema, a test and a docs entry.
const schemas = read('packages/shared/src/schemas.ts');
const used = [...block.matchAll(/parseRequest\((\w+),/g)].map((m) => m[1]);
if (!used.length) fail(`${file}: ${method} ${path} never calls parseRequest(Schema, ...)`);
for (const name of used) {
  if (!new RegExp(`export const ${name}\\b`).test(schemas))
    fail(`schemas.ts: no exported schema ${name}`);
  if (!/^(\w+Params|[A-Z]\w+(Query|Body))$/.test(name))
    fail(
      `schemas.ts: ${name} should be <Resource>Params, <Action><Resource>Query or <Action><Resource>Body`,
    );
}
if (
  /req\.(params|query|body)\b(?!\))/.test(
    block.replace(/parseRequest\(\w+, req\.(params|query|body)\)/g, ''),
  )
) {
  fail(`${file}: reads req.params/query/body without parseRequest`);
}

const testPath = `services/${svc}/test/${resource}.routes.test.ts`;
if (!existsSync(join(root, testPath))) fail(`${testPath}: missing`);
else if (!read(testPath).includes(`describe('${method} ${path}'`))
  fail(`${testPath}: no describe('${method} ${path}')`);

const docPath = `docs/api/${svc}.md`;
if (!existsSync(join(root, docPath))) fail(`${docPath}: missing`);
else if (!read(docPath).split('\n').includes(`### ${method} ${path}`))
  fail(`${docPath}: no "### ${method} ${path}" heading`);

// Envelope and errors.
if (/res\.(json|send)\(/.test(block))
  fail(`${file}: uses res.json/res.send; use sendData or throw HttpError`);
if (!/sendData\(/.test(block) && !/throw/.test(block))
  fail(`${file}: handler never calls sendData`);
if (method === 'POST' && /sendData\([^)]*201/.test(block) && !/res\.location\(/.test(block))
  fail(`${file}: 201 without a Location header`);
const codes = new Set(
  [...read('packages/shared/src/errors.ts').matchAll(/^\s+([A-Z_]+): \d{3},/gm)].map((m) => m[1]),
);
for (const [, code] of block.matchAll(/new HttpError\(\s*['"`]([^'"`]+)['"`]/g)) {
  if (!codes.has(code)) fail(`${file}: error code ${code} is not in ERROR_CODES`);
}
if (/HttpError\([^)]*FORBIDDEN/.test(block))
  fail(`${file}: FORBIDDEN used; another diner's resource is RESERVATION_NOT_FOUND`);

// Routes and files.
if (/\b(SELECT|INSERT|UPDATE|DELETE)\b[\s\S]{0,200}\b(FROM|INTO|SET)\b/.test(src))
  fail(`${file}: SQL in a route file; move it to src/data/${resource}.data.ts`);
if (/app\.use\(\s*['"`]\//.test(read(`services/${svc}/src/app.ts`)))
  fail(`services/${svc}/src/app.ts: mounts a path prefix in app.use`);
if (/:id\b/.test(path))
  fail(`path ${path}: name the param after its resource, e.g. :${resource.replace(/s$/, '')}Id`);
for (const seg of path.split('/').filter((s) => s && !s.startsWith(':'))) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(seg))
    fail(`path segment "${seg}" should be lowercase kebab-case`);
}
if (/:[a-z]+_/.test(path)) fail(`path ${path}: params are camelCase`);

// Time.
if (
  /\.(getHours|getMinutes|getDay|getDate|getMonth|getFullYear|toLocale\w*String|getTimezoneOffset)\(/.test(
    block,
  )
) {
  fail(`${file}: server-local time methods; convert only with packages/shared/src/time.ts`);
}

if (problems.length) {
  console.info(problems.map((p) => `FAIL ${p}`).join('\n'));
  process.exit(1);
}
console.info(`OK ${method} ${path} (${file})`);
