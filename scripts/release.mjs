#!/usr/bin/env node
// Cut a release: bump the version in every package.json, move the changelog's
// Unreleased notes under the new version, and print the commands that finish the job.
//
//   npm run release -- patch|minor|major [--dry-run]
//
// It edits files and nothing else. It never commits, tags, pushes or publishes:
// a person runs the printed commands after reading the diff.

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bump = process.argv[2];
const dryRun = process.argv.includes('--dry-run');

if (!['patch', 'minor', 'major'].includes(bump)) {
  console.error('Usage: npm run release -- <patch|minor|major> [--dry-run]');
  process.exit(1);
}

const readJson = (file) => JSON.parse(readFileSync(path.join(root, file), 'utf8'));
const rootPackage = readJson('package.json');
const [major, minor, patch] = rootPackage.version.split('.').map(Number);
const next =
  bump === 'major'
    ? `${major + 1}.0.0`
    : bump === 'minor'
      ? `${major}.${minor + 1}.0`
      : `${major}.${minor}.${patch + 1}`;

const changelogPath = path.join(root, 'CHANGELOG.md');
const changelog = readFileSync(changelogPath, 'utf8');
const unreleased = changelog.match(/## Unreleased\n([\s\S]*?)(?=\n## )/)?.[1].trim() ?? '';
if (!unreleased) {
  console.error('CHANGELOG.md has nothing under "## Unreleased". Add release notes first.');
  process.exit(1);
}

const files = ['package.json', ...rootPackage.workspaces.map((dir) => `${dir}/package.json`)];
console.info(`${dryRun ? '[dry run] ' : ''}Releasing ${rootPackage.version} -> ${next}\n`);

for (const file of files) {
  const pkg = readJson(file);
  console.info(`  ${file.padEnd(36)} ${pkg.version} -> ${next}`);
  if (!dryRun) {
    pkg.version = next;
    writeFileSync(path.join(root, file), `${JSON.stringify(pkg, null, 2)}\n`);
  }
}

const today = new Date().toISOString().slice(0, 10);
console.info(`  CHANGELOG.md                         Unreleased -> ${next} - ${today}`);
if (!dryRun) {
  writeFileSync(
    changelogPath,
    changelog.replace('## Unreleased\n', `## Unreleased\n\n## ${next} - ${today}\n`),
  );
}

console.info(`
Release notes:
${unreleased}

Review the diff, then run:
  git commit -am "Release v${next}"
  git tag v${next}
  git push origin main v${next}
  npm publish -w @rrc/shared
`);
