import ts from 'typescript';

const GROUPS = ['import', 'runtime', 'exportedType', 'localType'] as const;

export function findMisplacedDeclarations(file: CodeFile): MisplacedDeclaration[] {
  const sourceFile = toSourceFile(file);
  const misplaced: MisplacedDeclaration[] = [];
  let latest: Declaration | undefined;
  for (const statement of sourceFile.statements) {
    const declaration = toDeclaration(sourceFile, statement);
    if (latest && rankOf(declaration.group) < rankOf(latest.group)) {
      misplaced.push({ declaration, below: latest });
    } else if (!latest || rankOf(declaration.group) > rankOf(latest.group)) {
      latest = declaration;
    }
  }
  return misplaced;
}

/**
 * Moves each declaration to its group and keeps the order of the declarations within a group, so
 * the runtime code runs in the same order. A declaration moves with the comments right above it and
 * the comment on its last line; the comments at the top of the file that a blank line separates
 * from the first declaration stay at the top.
 */
export function reorderDeclarations(file: CodeFile): string {
  const sourceFile = toSourceFile(file);
  const text = sourceFile.text;
  const headerEnd = headerEndOf(sourceFile);
  const chunks = toChunks(sourceFile, headerEnd);
  const lastChunk = chunks.at(-1);
  if (!lastChunk) return text;

  const sorted = chunks.toSorted(
    (a, b) => rankOf(a.group) - rankOf(b.group) || a.index - b.index
  );
  let reordered = text.slice(0, headerEnd);
  let previous: Chunk | undefined;
  for (const chunk of sorted) {
    reordered += separatorBefore(chunk, previous, text, headerEnd);
    reordered += text.slice(chunk.start, chunk.end);
    previous = chunk;
  }
  return reordered + text.slice(lastChunk.end);
}

export function describeGroup(group: DeclarationGroup): string {
  switch (group) {
    case 'import':
      return 'import';
    case 'runtime':
      return 'runtime code';
    case 'exportedType':
      return 'exported type';
    case 'localType':
      return 'unexported type';
    default: {
      const unknownGroup: never = group;
      return unknownGroup;
    }
  }
}

function toSourceFile(file: CodeFile): ts.SourceFile {
  const scriptKind = file.path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(file.path, file.text, ts.ScriptTarget.Latest, true, scriptKind);
}

function toDeclaration(sourceFile: ts.SourceFile, statement: ts.Statement): Declaration {
  const start = statement.getStart(sourceFile);
  return {
    group: groupOf(statement),
    name: nameOf(statement, sourceFile),
    line: sourceFile.getLineAndCharacterOfPosition(start).line + 1,
  };
}

/** `export … from` re-exports another module, so it belongs with the imports. */
function groupOf(statement: ts.Statement): DeclarationGroup {
  if (ts.isImportDeclaration(statement) || ts.isImportEqualsDeclaration(statement)) {
    return 'import';
  }
  if (ts.isExportDeclaration(statement)) {
    if (statement.moduleSpecifier) return 'import';
    return statement.isTypeOnly ? 'exportedType' : 'runtime';
  }
  const isType =
    ts.isTypeAliasDeclaration(statement) ||
    ts.isInterfaceDeclaration(statement) ||
    (ts.isModuleDeclaration(statement) && holdsOnlyTypes(statement));
  if (!isType) return 'runtime';
  return isExported(statement) ? 'exportedType' : 'localType';
}

function holdsOnlyTypes(namespace: ts.ModuleDeclaration): boolean {
  const body = namespace.body;
  if (!body || !ts.isModuleBlock(body)) return false;
  return body.statements.every(
    (statement) => ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)
  );
}

function isExported(statement: ts.Statement): boolean {
  const modifiers = ts.canHaveModifiers(statement) ? ts.getModifiers(statement) : undefined;
  return (modifiers ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
}

function nameOf(statement: ts.Statement, sourceFile: ts.SourceFile): string {
  if (ts.isVariableStatement(statement)) {
    const firstVariable = statement.declarationList.declarations[0];
    if (firstVariable) return firstVariable.name.getText(sourceFile);
  }
  const isNamedDeclaration =
    ts.isFunctionDeclaration(statement) ||
    ts.isClassDeclaration(statement) ||
    ts.isTypeAliasDeclaration(statement) ||
    ts.isInterfaceDeclaration(statement) ||
    ts.isEnumDeclaration(statement) ||
    ts.isModuleDeclaration(statement);
  if (isNamedDeclaration && statement.name) return statement.name.getText(sourceFile);
  const firstLine = statement.getText(sourceFile).split('\n')[0] ?? '';
  return firstLine.slice(0, 60);
}

function rankOf(group: DeclarationGroup): number {
  return GROUPS.indexOf(group);
}

/** Where the comments right above the first statement start: the text before them is the header. */
function headerEndOf(sourceFile: ts.SourceFile): number {
  const first = sourceFile.statements[0];
  if (!first) return 0;
  const text = sourceFile.text;
  const comments = ts.getLeadingCommentRanges(text, first.getFullStart()) ?? [];
  let attachedStart = first.getStart(sourceFile);
  for (const comment of comments.toReversed()) {
    if (isBlankLineBetween(text, comment.end, attachedStart)) break;
    attachedStart = comment.pos;
  }
  const detachedComments = comments.filter((comment) => comment.pos < attachedStart);
  return detachedComments.at(-1)?.end ?? 0;
}

function toChunks(sourceFile: ts.SourceFile, headerEnd: number): Chunk[] {
  const text = sourceFile.text;
  const chunks: Chunk[] = [];
  let previousEnd = headerEnd;
  sourceFile.statements.forEach((statement, index) => {
    const start = startWithCommentsOf(statement, sourceFile, previousEnd);
    const end = endWithLineCommentOf(statement, text);
    chunks.push({ index, group: groupOf(statement), start, end });
    previousEnd = end;
  });
  return chunks;
}

/**
 * The comment on the last line of the previous statement belongs to that statement, so the first
 * comment that starts after `previousEnd` starts this one.
 */
function startWithCommentsOf(
  statement: ts.Statement,
  sourceFile: ts.SourceFile,
  previousEnd: number
): number {
  const comments = ts.getLeadingCommentRanges(sourceFile.text, statement.getFullStart()) ?? [];
  const firstOwnComment = comments.find((comment) => comment.pos >= previousEnd);
  return firstOwnComment?.pos ?? statement.getStart(sourceFile);
}

function endWithLineCommentOf(statement: ts.Statement, text: string): number {
  const lineComments = ts.getTrailingCommentRanges(text, statement.end) ?? [];
  return lineComments.at(-1)?.end ?? statement.end;
}

/**
 * Statements that stay next to each other keep the space between them; statements that come
 * together only after the move get one blank line.
 */
function separatorBefore(
  chunk: Chunk,
  previous: Chunk | undefined,
  text: string,
  headerEnd: number
): string {
  if (!previous) {
    if (chunk.index === 0) return text.slice(headerEnd, chunk.start);
    return headerEnd > 0 ? '\n\n' : '';
  }
  if (chunk.index === previous.index + 1) return text.slice(previous.end, chunk.start);
  return '\n\n';
}

function isBlankLineBetween(text: string, from: number, to: number): boolean {
  const lineBreaks = text.slice(from, to).match(/\n/g) ?? [];
  return lineBreaks.length >= 2;
}

export type CodeFile = { path: string; text: string };

export type DeclarationGroup = (typeof GROUPS)[number];

export type Declaration = { group: DeclarationGroup; name: string; line: number };

/** `declaration` stands in the file below `below`, whose group should come after its own. */
export type MisplacedDeclaration = { declaration: Declaration; below: Declaration };

type Chunk = { index: number; group: DeclarationGroup; start: number; end: number };
