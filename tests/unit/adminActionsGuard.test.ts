import { globSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { expect, test } from 'vitest';

// Every server action is a public HTTP endpoint, whatever page it is used on, and the admin layout does not
// run for it. So each one must start with its own `await requireAdmin()`. New files are found by pattern.
const FILES = globSync(['app/admin/**/*.{ts,tsx}', 'lib/admin/**/*.{ts,tsx}', 'components/admin/**/*.{ts,tsx}'])
  .map((file) => file.replaceAll('\\', '/'));

/** The only actions a signed-out visitor may call. */
const PUBLIC_ACTIONS = ['app/admin/login/actions.ts requestSignInLink'];

/** Names of the server actions in a file that do not call requireAdmin() first. */
function unguardedActions(code: string): string[] {
  const source = ts.createSourceFile('file.tsx', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const isAction = directive(source.statements);
  const realGuard = source.statements.some((s) =>
    ts.isImportDeclaration(s) && (s.moduleSpecifier as ts.StringLiteral).text === '@/lib/auth/requireAdmin'
    && s.importClause?.namedBindings?.getText() === '{ requireAdmin }');
  const guarded = (fn: ts.Node | undefined) => realGuard && startsWithGuard(fn);

  if (isAction) {
    for (const statement of source.statements) {
      const exported = ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
      if (ts.isExportDeclaration(statement) && !statement.isTypeOnly) found.push(statement.getText());
      else if (ts.isExportAssignment(statement)) found.push('default');
      else if (!exported) continue;
      else if (ts.isFunctionDeclaration(statement)) {
        if (!guarded(statement)) found.push(statement.name?.text ?? 'default');
      } else if (ts.isVariableStatement(statement)) {
        for (const { name, initializer } of statement.declarationList.declarations) {
          if (!guarded(initializer)) found.push(name.getText());
        }
      }
    }
  }
  // Actions written inline, with 'use server' as the first line of a function.
  (function visit(node: ts.Node) {
    const body = ts.isFunctionLike(node) && 'body' in node ? (node.body as ts.Node | undefined) : undefined;
    if (body && ts.isBlock(body) && directive(body.statements) && !guarded(node)) found.push('inline action');
    ts.forEachChild(node, visit);
  })(source);
  return found;
}

function directive(statements: ts.NodeArray<ts.Statement>): boolean {
  for (const s of statements) {
    if (!ts.isExpressionStatement(s) || !ts.isStringLiteral(s.expression)) return false;
    if (s.expression.text === 'use server') return true;
  }
  return false;
}

function startsWithGuard(fn: ts.Node | undefined): boolean {
  if (!fn || !(ts.isFunctionDeclaration(fn) || ts.isArrowFunction(fn) || ts.isFunctionExpression(fn) || ts.isMethodDeclaration(fn))) return false;
  if (!fn.body || !ts.isBlock(fn.body)) return false;
  const first = fn.body.statements.find((s) => !(ts.isExpressionStatement(s) && ts.isStringLiteral(s.expression)));
  if (!first) return false;
  const declarations = ts.isVariableStatement(first) ? first.declarationList.declarations : undefined;
  const expression = ts.isExpressionStatement(first) ? first.expression : declarations?.length === 1 ? declarations[0].initializer : undefined;
  return expression?.getText() === 'await requireAdmin()';
}

test('every admin server action calls requireAdmin() first', () => {
  const unguarded = FILES.flatMap((file) => unguardedActions(readFileSync(file, 'utf8')).map((name) => `${file} ${name}`));
  // Equal, not a subset: an exception that no longer exists has to leave the list too.
  expect(unguarded).toEqual(PUBLIC_ACTIONS);
});

const IMPORT = "import { requireAdmin } from '@/lib/auth/requireAdmin';";
test.each([
  ['a guarded function', `'use server';${IMPORT} export async function a() { await requireAdmin(); }`, []],
  ['a guarded arrow with the result used', `'use server';${IMPORT} export const a = async () => { const { userId } = await requireAdmin(); }`, []],
  ['helpers and types', `'use server'; export type T = 1; async function helper() {}`, []],
  ['a file without actions', `export async function a() {}`, []],
  ['no check', `'use server'; export async function a() {}`, ['a']],
  ['a check that is not awaited', `'use server';${IMPORT} export async function a() { requireAdmin(); }`, ['a']],
  ['a check that comes second', `'use server';${IMPORT} export async function a(x) { await save(x); await requireAdmin(); }`, ['a']],
  ['a check in a comment', `'use server';${IMPORT} export async function a() { /* await requireAdmin() */ await save(); }`, ['a']],
  ['a look-alike check', `'use server'; import { requireAdmin } from './fake'; export async function a() { await requireAdmin(); }`, ['a']],
  ['a wrapped action', `'use server';${IMPORT} export const a = wrap(async () => { await requireAdmin(); });`, ['a']],
  ['a separate export', `'use server'; async function a() {} export { a };`, ['export { a };']],
  ['a default export', `'use server'; export default async function () {}`, ['default']],
  ['an inline action', `export function Page() { async function a() { 'use server'; await save(); } }`, ['inline action']],
  ['a guarded inline action', `${IMPORT} export function Page() { async function a() { 'use server'; await requireAdmin(); } }`, []],
])('the guard handles %s', (_name, code, expected) => {
  expect(unguardedActions(code)).toEqual(expected);
});
