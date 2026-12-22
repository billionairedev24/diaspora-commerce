import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const web = resolve(__dirname, '../../..');

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    if (name === 'node_modules' || name.startsWith('.')) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : path.endsWith('.tsx') ? [path] : [];
  });

describe('visually hidden content', () => {
  it('never hides a <table> itself: tables ignore the 1px height and leave a huge blank area below the page', () => {
    const roots = ['apps/seller-center/src', 'apps/staff-console/src', 'apps/storefront/src', 'packages/ui/src'];
    const offenders = roots.flatMap((r) => sources(join(web, r))).filter((f) => /<table[^>]*(at-visually-hidden|sr-only)/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
