// The guest cases of conformance/primitive-type-names and their digest.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const dir = new URL('../conformance/primitive-type-names/', import.meta.url);
export const { cases } = JSON.parse(readFileSync(new URL('cases.json', dir)));

/** Covers the name and the bytes of cases.json and of every source file it lists. */
export function casesSha256() {
  const all = createHash('sha256');
  for (const name of ['cases.json', ...Object.keys(cases).map(id => `${id}.atto`).sort()]) {
    const bytes = readFileSync(new URL(name, dir));
    all.update(`${name}\0${createHash('sha256').update(bytes).digest('hex')}\n`);
  }
  return all.digest('hex');
}
