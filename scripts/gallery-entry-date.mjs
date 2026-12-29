import { execFileSync } from 'node:child_process';

/**
 * Date of the last commit that touched one gallery's block in registry.js, or
 * null. Per block, so editing one gallery's text does not restamp the others.
 * Relies on the registry's layout: `slug:` opens the block, `  },` closes it.
 */
export function galleryEntryDate(slug, repoRoot) {
  try {
    const output = execFileSync(
      'git',
      ['log', '-1', '-s', '--format=%cs', '-L', `/slug: '${slug}',/,/^  },/:src/lib/galleries/registry.js`],
      { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );
    return output.match(/^\d{4}-\d{2}-\d{2}$/m)?.[0] ?? null;
  } catch {
    return null;
  }
}
