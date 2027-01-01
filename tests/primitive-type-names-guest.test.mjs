// Checks the guest case files and the recorded results. Runs no compiler.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { cases, casesSha256 } from '../tools/primitive-type-names-cases.mjs';

const at = path => new URL(`../conformance/${path}`, import.meta.url);
const source = id => readFileSync(at(`primitive-type-names/${id}.atto`), 'utf8');

test('every case has a file and every file has a case', () => {
  const files = readdirSync(at('primitive-type-names/')).filter(f => f.endsWith('.atto')).map(f => f.slice(0, -5));
  assert.deepEqual(files.sort(), Object.keys(cases).sort());
});

test('a refused case has an accepted twin, and says so', () => {
  for (const [id, c] of Object.entries(cases)) {
    assert.match(source(id), /^\/\/ .+\n(\/\/ .+\n)*[^/]/, id);
    assert.match(source(id), /pub fnc main\(\): int \{/, id);
    assert.equal(c.refused === true, source(id).startsWith('// Refused: '), id);
    if (c.refused) assert.equal(cases[c.twin].expect, 42, id);
    else assert.equal(c.expect, 42, id);
  }
});

test('the cases cover the obligations of the decision', () => {
  const all = Object.keys(cases).map(source).join('\n');
  for (const name of ['int', 'i64', 'int64', 'bool', 'boolean']) assert.match(all, new RegExp(`\\b${name}\\b`), name);
  for (const id of ['mixed-params', 'mixed-spellings', 'generic-identity', 'overload-duplicate', 'div-i64-double', 'div-i64-to-int']) assert.ok(cases[id], id);
});

test('recorded results name a commit and answer every case', () => {
  const { runs } = JSON.parse(readFileSync(at('primitive-type-names-results.json')));
  for (const run of runs) {
    assert.match(run.commit, /^[0-9a-f]{40}$/, run.backend);
    assert.equal(run.cases_sha256, casesSha256(), `${run.backend}: the cases changed after this run, so run it again`);
    assert.deepEqual(Object.keys(run.results).sort(), Object.keys(cases).sort(), run.backend);
    for (const [id, r] of Object.entries(run.results)) {
      assert.ok(['PASS', 'UNSUPPORTED', 'FAIL'].includes(r.status), `${run.backend} ${id}: ${r.status}`);
      if (r.status === 'FAIL') assert.ok(Number.isInteger(r.value), `${run.backend} ${id}: a failure records the value the program gave`);
      assert.equal(Boolean(r.diagnostic), r.status === 'UNSUPPORTED' || (cases[id].refused === true && r.status === 'PASS'), `${run.backend} ${id}`);
      if (r.status === 'PASS' && cases[id].refused) assert.equal(run.results[cases[id].twin].status, 'PASS', `${run.backend} ${id}`);
    }
  }
  assert.equal(new Set(runs.map(r => r.backend)).size, runs.length);
});
