import fs from 'node:fs';
import path from 'node:path';
import { builtinModules } from 'node:module';
import ts from 'typescript';

const root = process.cwd();
const slash = value => value.split(path.sep).join('/');
const relative = file => slash(path.relative(root, file));
const exists = file => fs.existsSync(file) && fs.statSync(file).isFile();
const excluded = new Set(['node_modules', 'dist', 'build', '.nuxt', '.output', '.git', 'coverage']);
const errors = [];
const report = (file, message) => errors.push(relative(file) + ': ' + message);
const workspaces = new Map();
for (const parent of ['apps', 'packages']) {
  const directory = path.join(root, parent);
  if (!fs.existsSync(directory)) continue;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const base = path.join(directory, entry.name);
    const manifest = path.join(base, 'package.json');
    if (exists(manifest)) {
      const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
      if (pkg.name) workspaces.set(pkg.name, { base, pkg });
    }
  }
}

function sourceFile(candidate) {
  const withoutJs = candidate.replace(/\.(?:mjs|cjs|js|jsx)$/, '');
  const candidates = withoutJs !== candidate
    ? [withoutJs + '.ts', withoutJs + '.tsx', withoutJs + '.mts', withoutJs + '.cts', candidate]
    : [candidate, ...['.ts', '.tsx', '.vue', '.js', '.jsx', '.mts', '.cts'].map(ext => candidate + ext)];
  candidates.push(...['index.ts', 'index.tsx', 'index.vue', 'index.js'].map(name => path.join(candidate, name)));
  return candidates.find(exists);
}

function area(file) {
  const name = relative(file);
  const workspace = /^(apps\/[^/]+|packages\/[^/]+)\//.exec(name)?.[1] || '';
  const local = workspace ? name.slice(workspace.length + 1) : name;
  const module = /(?:^|\/)(modules|features)\/([^/]+)(?:\/([^/]+))?/.exec(local);
  return { name, workspace, local, base: path.join(root, workspace),
    shared: /^(?:packages\/shared\/|(?:src\/)?shared\/)/.test(name) || /^(?:src\/|app\/)?shared\//.test(local),
    client: workspace === 'apps/web' && !local.startsWith('server/') || local.startsWith('app/') || local.startsWith('src/features/'),
    server: local.startsWith('server/'),
    module: module ? workspace + '/' + module[1] + '/' + module[2] : undefined,
    moduleKind: module?.[1],
    layer: module?.[3],
    composition: /^(?:src\/)?composition\.[cm]?[jt]s$/.test(local),
  };
}

function resolveImport(file, specifier) {
  const from = area(file);
  const asset = /\.(?:svg|png|jpe?g|gif|webp|ico|woff2?|ttf|css)(?:\?(?:url|raw|inline))?$/.test(specifier);
  if (asset) {
    const name = specifier.replace(/\?(?:url|raw|inline)$/, '');
    if (name.startsWith('/')) return { internal: true, target: sourceFile(path.join(from.base, 'public', name.slice(1))) };
    specifier = name;
  }
  if (specifier.startsWith('.')) return { internal: true, target: sourceFile(path.resolve(path.dirname(file), specifier)) };
  const alias = /^(~~|@@|~|@)\//.exec(specifier);
  if (alias) {
    const base = alias[1].length === 2 ? from.base : path.join(from.base, fs.existsSync(path.join(from.base, 'app')) ? 'app' : 'src');
    return { internal: true, target: sourceFile(path.join(base, specifier.slice(alias[0].length))) };
  }
  for (const [name, { base, pkg }] of workspaces) {
    if (specifier !== name && !specifier.startsWith(name + '/')) continue;
    const subpath = specifier.slice(name.length + 1);
    let entry = subpath || pkg.source || (typeof pkg.exports === 'string' ? pkg.exports : undefined) || pkg.main || 'src/index.ts';
    entry = entry.replace(/^\.\//, '').replace(/^dist\//, 'src/');
    return { internal: true, target: sourceFile(path.join(base, entry)), boundary: path.join(base, 'src/index.ts') };
  }
  if (['#imports', '#app', '#components', 'nuxt/app'].includes(specifier)) return { virtual: true };
  // Root package declarations distinguish scoped external packages from unknown internal aliases.
  let directory = path.dirname(file);
  let declared = false;
  while (directory.startsWith(root)) {
    const configFile = path.join(directory, 'tsconfig.json');
    if (exists(configFile)) {
      const config = ts.readConfigFile(configFile, name => fs.readFileSync(name, 'utf8')).config;
      for (const pattern of Object.keys(config?.compilerOptions?.paths || {})) {
        const star = pattern.indexOf('*');
        if (star < 0 ? specifier === pattern : specifier.startsWith(pattern.slice(0, star)) && specifier.endsWith(pattern.slice(star + 1))) return { internal: true, alias: true };
      }
    }
    const manifest = path.join(directory, 'package.json');
    if (exists(manifest)) {
      const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
      const moduleId = specifier.replace(/\?(?:url|raw|inline)$/, '');
      const name = moduleId.startsWith('@') ? moduleId.split('/').slice(0, 2).join('/') : moduleId.split('/')[0];
      declared ||= Boolean(pkg.dependencies?.[name] || pkg.devDependencies?.[name] || pkg.peerDependencies?.[name]);
    }
    if (directory === root) break;
    directory = path.dirname(directory);
  }
  if (/^[#~]/.test(specifier) || specifier.startsWith('/') || (!declared && specifier.startsWith('@') && !forbiddenExternal(specifier))) return { internal: true, alias: true };
  return {};
}

const runtime = new Set(builtinModules.map(name => name.replace(/^node:/, '')));
const forbiddenExternal = specifier => runtime.has(specifier.replace(/^node:/, '')) || /^(?:node:|@prisma\/|prisma(?:\/|$)|drizzle-orm(?:\/|$)|@clerk\/|express(?:\/|$)|fastify(?:\/|$)|@fastify\/|react(?:-dom)?(?:\/|$)|vue(?:\/|$)|nuxt(?:\/|$)|h3(?:\/|$)|nitropack(?:\/|$)|pg(?:\/|$)|postgres(?:\/|$)|mysql2(?:\/|$)|jsonwebtoken(?:\/|$)|bcrypt(?:js)?(?:\/|$)|dotenv(?:\/|$))/.test(specifier);

function inspectImport(file, specifier) {
  const from = area(file);
  const resolved = resolveImport(file, specifier);
  const inner = ['domain', 'application'].includes(from.layer);
  const publicModule = from.moduleKind === 'modules' && /^index\.[cm]?[jt]sx?$/.test(from.layer || '');
  if (from.layer === 'http' && /^(?:@prisma\/|prisma(?:\/|$)|drizzle-orm(?:\/|$)|pg(?:\/|$)|postgres(?:\/|$)|mysql2(?:\/|$))/.test(specifier)) report(file, 'http cannot query ORM directly: ' + specifier);
  if ((inner || publicModule || from.shared) && (forbiddenExternal(specifier) || resolved.virtual)) report(file, (publicModule ? 'public module' : from.layer || 'shared') + ' cannot import framework/ORM/runtime ' + specifier);
  if (resolved.virtual && !from.client && !from.server) report(file, 'framework virtual import is only supported in Nuxt client/server adapters: ' + specifier);
  if (resolved.internal && !resolved.target) {
    report(file, 'cannot resolve internal import/alias ' + specifier + '; configure its explicit mapping in scripts/check-architecture.mjs');
  }
  const target = resolved.target || resolved.boundary;
  if (!target) return;
  const to = area(target);
  const publicTarget = to.moduleKind === 'modules' && /^index\.[cm]?[jt]sx?$/.test(to.layer || '');
  if (publicModule && !to.shared && !publicTarget && !['domain', 'application'].includes(to.layer)) report(file, 'public module entrypoint may expose only domain/application contracts: ' + specifier);
  if (from.shared && (!to.shared || forbiddenExternal(specifier))) report(file, 'shared cannot import application code: ' + specifier);
  if (from.workspace.startsWith('apps/') && to.workspace.startsWith('apps/') && from.workspace !== to.workspace) report(file, 'application boundary forbids cross-app imports: ' + specifier);
  if (from.client && to.server) report(file, 'client cannot import server code: ' + specifier);
  if (from.server && to.client) report(file, 'server cannot import client/UI code: ' + specifier);
  if (from.module && to.module && from.module !== to.module && !from.composition && !/^index\.[cm]?[jt]sx?$/.test(to.layer || '')) report(file, 'use the other module public entrypoint: ' + specifier);
  if (inner && !to.shared) {
    const allowed = from.layer === 'domain' ? ['domain'] : ['domain', 'application'];
    if (!allowed.includes(to.layer) && !(from.layer === 'application' && publicTarget)) report(file, from.layer + ' cannot depend on an outer layer: ' + specifier);
  }
  if (from.layer === 'http' && (to.layer === 'infrastructure' || /^(?:src\/)?(?:db|composition)(?:\/|\.)/.test(to.local))) report(file, 'http must use injected application services: ' + specifier);
}

// Parse HTML tags with quoted attributes and comments; only top-level SFC scripts are code.
function vueScripts(file, text) {
  const blocks = [];
  let position = 0;
  let depth = 0;
  while (position < text.length) {
    const start = text.indexOf('<', position);
    if (start < 0) break;
    const interpolation = text.indexOf('{{', position);
    if (depth > 0 && interpolation >= 0 && interpolation < start) {
      let cursor = interpolation + 2, quote = '', braces = 0;
      for (; cursor < text.length; cursor++) {
        const char = text[cursor];
        if (quote) {
          if (char === '\\') cursor++;
          else if (char === quote) quote = '';
        } else if (char === '"' || char === "'" || char.charCodeAt(0) === 96) quote = char;
        else if (char === '}' && text[cursor + 1] === '}' && braces === 0) break;
        else if (char === '{') braces++;
        else if (char === '}') braces--;
      }
      position = cursor + 2;
      continue;
    }
    if (text.startsWith('<!--', start)) {
      const end = text.indexOf('-->', start + 4);
      position = end < 0 ? text.length : end + 3;
      continue;
    }
    if (!/^<\/?[A-Za-z][\w:-]*(?=[\s/>])/.test(text.slice(start))) { position = start + 1; continue; }
    let end = start + 1;
    let quote = '';
    for (; end < text.length; end++) {
      const char = text[end];
      if (quote) { if (char === quote) quote = ''; }
      else if (char === '"' || char === "'") quote = char;
      else if (char === '>') break;
    }
    const tag = text.slice(start + 1, end);
    position = end + 1;
    const match = /^\s*(\/?)\s*([\w-]+)/.exec(tag);
    if (!match) continue;
    const closing = Boolean(match[1]);
    const name = match[2].toLowerCase();
    if (depth === 0 && !closing && ['script', 'style'].includes(name)) {
      const close = new RegExp('</' + name + '\\s*>', 'ig');
      close.lastIndex = position;
      const closingTag = close.exec(text);
      if (!closingTag) { report(file, 'unterminated Vue ' + name + ' block'); break; }
      if (name === 'script') {
        const src = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/.exec(tag);
        if (src) inspectImport(file, src[1] || src[2] || src[3]);
        blocks.push(text.slice(position, closingTag.index));
      }
      position = close.lastIndex;
    } else if (closing) depth = Math.max(0, depth - 1);
    else if (!/\/\s*$/.test(tag) && !['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'].includes(name)) depth++;
  }
  return blocks;
}

function scan(file) {
  const text = fs.readFileSync(file, 'utf8');
  const blocks = file.endsWith('.vue') ? vueScripts(file, text) : [text];
  for (const block of blocks) {
    const source = ts.createSourceFile(file + (file.endsWith('.vue') ? '.ts' : ''), block, ts.ScriptTarget.Latest, true);
    const inner = ['domain', 'application'].includes(area(file).layer);
    function visit(node) {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) inspectImport(file, node.moduleSpecifier.text);
      if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && node.moduleReference.expression) inspectImport(file, node.moduleReference.expression.text);
      if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) inspectImport(file, node.argument.literal.text);
      if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || ts.isIdentifier(node.expression) && node.expression.text === 'require')) {
        const argument = node.arguments[0];
        if (argument && (ts.isStringLiteral(argument) || ts.isNoSubstitutionTemplateLiteral(argument))) inspectImport(file, argument.text);
        else report(file, 'nonliteral dynamic module path cannot be checked; use a literal import');
      }
      if (inner && ((ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) && /^(?:process(?:\.|\[)|import\.meta(?:\.|\[)|globalThis\.(?:process|fetch)|Deno(?:\.|\[)|Bun(?:\.|\[))/.test(node.getText(source)) || ts.isCallExpression(node) && ts.isIdentifier(node.expression) && ['fetch', 'useRuntimeConfig'].includes(node.expression.text))) report(file, 'domain/application cannot access runtime/environment directly; inject a dependency');
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
}

function walk(directory) {
  if (!fs.existsSync(directory)) return;
  for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
    if (excluded.has(item.name) || item.isSymbolicLink()) continue;
    const file = path.join(directory, item.name);
    if (item.isDirectory()) walk(file);
    else if (/\.(?:[cm]?[jt]sx?|vue)$/.test(item.name)) scan(file);
  }
}
for (const directory of ['src', 'app', 'server', 'shared']) walk(path.join(root, directory));
for (const parent of ['apps', 'packages']) {
  const directory = path.join(root, parent);
  if (!fs.existsSync(directory)) continue;
  for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
    if (!item.isDirectory()) continue;
    for (const source of ['src', 'app', 'server', 'shared']) walk(path.join(directory, item.name, source));
  }
}
if (errors.length) {
  console.error('Architecture check failed:\n' + [...new Set(errors)].join('\n'));
  process.exitCode = 1;
} else console.log('Architecture check passed. Static explicit imports checked; Nuxt auto-imports are not analyzed.');
