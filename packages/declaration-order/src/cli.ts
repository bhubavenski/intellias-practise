#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  describeGroup,
  findMisplacedDeclarations,
  reorderDeclarations,
  type MisplacedDeclaration,
} from './declaration-order.ts';

/** Folders of installed packages, build output and generated code; folders starting with a dot too. */
const SKIPPED_FOLDERS = new Set(['node_modules', 'dist', 'build', 'generated']);
const TYPESCRIPT_FILE = /\.[cm]?tsx?$/;

const shouldFix = process.argv.includes('--fix');
let misplacedCount = 0;
let reorderedCount = 0;

for (const filePath of listTypeScriptFiles(process.cwd())) {
  const file = { path: filePath, text: fs.readFileSync(filePath, 'utf8') };
  const misplaced = findMisplacedDeclarations(file);
  if (misplaced.length === 0) continue;

  if (shouldFix) {
    fs.writeFileSync(filePath, reorderDeclarations(file));
    reorderedCount += 1;
    continue;
  }
  const relativePath = path.relative(process.cwd(), filePath);
  for (const declaration of misplaced) console.log(describeMisplaced(relativePath, declaration));
  misplacedCount += misplaced.length;
}

if (shouldFix) {
  console.log(`Reordered the declarations of ${reorderedCount} files.`);
} else if (misplacedCount > 0) {
  console.log(
    `\n${misplacedCount} declarations are out of order: imports, then runtime code, then exported ` +
      'types, then unexported types. "pnpm run lint:fix" reorders them.'
  );
  process.exitCode = 1;
}

function listTypeScriptFiles(folder: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const entryPath = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      const isSkipped = SKIPPED_FOLDERS.has(entry.name) || entry.name.startsWith('.');
      if (!isSkipped) files.push(...listTypeScriptFiles(entryPath));
    } else if (TYPESCRIPT_FILE.test(entry.name) && !entry.name.endsWith('.d.ts')) {
      files.push(entryPath);
    }
  }
  return files;
}

function describeMisplaced(relativePath: string, misplaced: MisplacedDeclaration): string {
  const declaration = misplaced.declaration;
  const below = misplaced.below;
  return (
    `${relativePath}:${declaration.line} ${describeGroup(declaration.group)} ` +
    `"${declaration.name}" stands below ${describeGroup(below.group)} "${below.name}" ` +
    `(line ${below.line})`
  );
}
