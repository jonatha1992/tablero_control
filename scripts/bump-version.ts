/**
 * Incrementa patch semver y sincroniza version.ts, package.json y public/version.json.
 * Se ejecuta automáticamente vía prebuild antes de `next build`.
 */
import { execFileSync } from 'node:child_process';
import fs from 'fs';
import path from 'path';

const root = process.cwd();
const versionFilePath = path.join(root, 'src/config/version.ts');
const versionJsonPath = path.join(root, 'public/version.json');
const packageJsonPath = path.join(root, 'package.json');

function bumpVersion(): void {
  const content = fs.readFileSync(versionFilePath, 'utf8');

  const versionMatch = content.match(/APP_VERSION = ['"](\d+)\.(\d+)\.(\d+)['"]/);
  if (!versionMatch) {
    throw new Error('Version pattern not found in src/config/version.ts');
  }

  const [, major, minor, patch] = versionMatch;
  const newPatch = parseInt(patch, 10) + (process.env.SKIP_VERSION_BUMP === '1' ? 0 : 1);
  const newVersion = `${major}.${minor}.${newPatch}`;
  const today = new Date().toISOString().split('T')[0];

  const newContent = content
    .replace(/APP_VERSION = ['"].*['"]/, `APP_VERSION = '${newVersion}'`)
    .replace(/BUILD_DATE = ['"].*['"]/, `BUILD_DATE = '${today}'`);

  fs.writeFileSync(versionFilePath, newContent, 'utf8');

  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8')) as { version?: string };
  pkg.version = newVersion;
  fs.writeFileSync(packageJsonPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

  const envSha = (process.env.GIT_SHA || process.env.VITE_GIT_COMMIT || '').trim();
  let sha = envSha && envSha !== 'unknown' ? envSha.slice(0, 7) : '';
  if (!sha) {
    try {
      sha = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' }).trim().slice(0, 7) || 'unknown';
    } catch {
      sha = 'unknown';
    }
  }
  const fecha = (process.env.BUILD_DATE || process.env.BUILD_TIME || '').trim() || new Date().toISOString();
  const versionJson = { version: newVersion, sha, fecha, commit: sha, builtAt: fecha };
  fs.writeFileSync(versionJsonPath, `${JSON.stringify(versionJson, null, 2)}\n`, 'utf8');

  console.log(`Version bumped: ${major}.${minor}.${patch} → ${newVersion}`);
  console.log(`Build date updated: ${today}`);
}

try {
  bumpVersion();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error('Error bumping version:', message);
  process.exit(1);
}
