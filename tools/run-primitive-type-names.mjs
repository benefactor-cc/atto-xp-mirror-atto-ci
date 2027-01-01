#!/usr/bin/env node
// Runs conformance/primitive-type-names on one compiler and prints its results as JSON.
//   node tools/run-primitive-type-names.mjs BACKEND COMMIT COMMAND [ARG...]
// COMMAND gets a source file as its last argument. It must compile and run the
// file and print main's value as the last line of stdout, or exit nonzero with
// a diagnostic on stderr when the compiler refuses the file.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cases, casesSha256, dir } from './primitive-type-names-cases.mjs';

const [backend, commit, command, ...args] = process.argv.slice(2);
if (!command || !/^[0-9a-f]{40}$/.test(commit)) {
  console.error('usage: run-primitive-type-names.mjs BACKEND COMMIT COMMAND [ARG...]');
  process.exit(2);
}

const runs = {};
for (const id of Object.keys(cases)) {
  const file = fileURLToPath(new URL(`${id}.atto`, dir));
  const r = spawnSync(command, [...args, file], { encoding: 'utf8', timeout: 60_000 });
  // A panic or an uncaught exception is a crash, never a refusal.
  const broken = /panicked at|Exception in thread|Unhandled exception|AddressSanitizer/.test(r.stderr ?? '');
  const diagnostic = !broken && r.stderr?.split('\n').find(line => line.trim())?.replaceAll(file, `${id}.atto`)
    .replace(/\bores[\w-]*:? ?/gi, ''); // a tool's own name is not part of its diagnostic
  if (r.error || r.signal) runs[id] = { crashed: r.signal ?? r.error.code };
  else if (r.status === 0) runs[id] = { value: Number(r.stdout.trim().split('\n').at(-1)) };
  else runs[id] = diagnostic ? { refused: diagnostic.trim().slice(0, 300) } : { crashed: `exit ${r.status} without a diagnostic` };
}

const results = {};
for (const [id, want] of Object.entries(cases)) {
  const got = runs[id];
  if (got.crashed) results[id] = { status: 'FAIL', ...got };
  else if (!want.refused) results[id] = got.refused ? { status: 'UNSUPPORTED', diagnostic: got.refused }
    : got.value === want.expect ? { status: 'PASS' } : { status: 'FAIL', value: got.value };
  else if (!got.refused) results[id] = { status: 'FAIL', value: got.value };
  else results[id] = { status: runs[want.twin].value === cases[want.twin].expect ? 'PASS' : 'UNSUPPORTED', diagnostic: got.refused };
}
console.log(JSON.stringify({ backend, commit, cases_sha256: casesSha256(), results }, null, 2));
process.exit(Object.values(results).some(r => r.status === 'FAIL') ? 1 : 0);
