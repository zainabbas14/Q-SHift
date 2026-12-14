import ts from 'typescript';
import { createHash } from 'node:crypto';
import { supportedRecipe, MIGRATION_NOTES } from './recipes.mjs';

export const REPORT_SCHEMA = 'qshift.migration-report.v1';
export const sha256 = (value) => createHash('sha256').update(value).digest('hex');
export const codeFile = (path) => /\.(?:[cm]?[jt]sx?)$/i.test(path) && !/\.d\.[cm]?ts$/i.test(path);
export const nonRuntime = (path) =>
  /(?:^|\/)(?:tests?|__tests__|fixtures?|examples?|demos?)(?:\/|$)|\.(?:test|spec)\.[cm]?[jt]sx?$/i.test(
    path,
  );
export const ignoredPath = (path) =>
  /(?:^|\/)(?:\.git|\.qshift|node_modules|dist|build|coverage|vendor|\.next|\.venv)(?:\/|$)|(?:^|\/)\.(?:env|npmrc|pypirc)|\.(?:pem|key|p12|pfx)$/i.test(
    path,
  );
export function safePath(path) {
  if (
    typeof path !== 'string' ||
    path.length > 400 ||
    !path ||
    /[\\\x00-\x1f\x7f`]/.test(path) ||
    path.includes(':') ||
    path.startsWith('/') ||
    path.split('/').some((p) => !p || p === '.' || p === '..') ||
    ignoredPath(path)
  )
    throw new Error('Unsafe or excluded repository path.');
  return path;
}

const keyAlgorithms = {
  rsa: ['RSA', 'key-generation'],
  'rsa-pss': ['RSA-PSS', 'signature'],
  ec: ['EC', 'key-generation'],
  ed25519: ['Ed25519', 'signature'],
  ed448: ['Ed448', 'signature'],
  x25519: ['X25519', 'key-establishment'],
  x448: ['X448', 'key-establishment'],
  dh: ['Diffie-Hellman', 'key-establishment'],
  dsa: ['DSA', 'signature'],
};
const webAlgorithms = {
  'RSASSA-PKCS1-v1_5': ['RSA', 'signature'],
  'RSA-PSS': ['RSA-PSS', 'signature'],
  'RSA-OAEP': ['RSA-OAEP', 'encryption'],
  ECDSA: ['ECDSA', 'signature'],
  ECDH: ['ECDH', 'key-establishment'],
  Ed25519: ['Ed25519', 'signature'],
  X25519: ['X25519', 'key-establishment'],
};

export function analyzeFiles(
  files,
  source = { kind: 'local', label: 'Local checkout' },
  coverage = {},
) {
  const roots = new Map(files.filter((f) => codeFile(f.path)).map((f) => [f.path, f.content]));
  const host = {
    getSourceFile: (path, languageVersion) =>
      roots.has(path)
        ? ts.createSourceFile(path, roots.get(path), languageVersion, true)
        : undefined,
    getDefaultLibFileName: () => '',
    writeFile() {},
    getCurrentDirectory: () => '',
    getDirectories: () => [],
    fileExists: (path) => roots.has(path),
    readFile: (path) => roots.get(path),
    getCanonicalFileName: (path) => path,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
  };
  const program = ts.createProgram(
    [...roots.keys()],
    { allowJs: true, noLib: true, noResolve: true, target: ts.ScriptTarget.Latest },
    host,
  );
  const checker = program.getTypeChecker();
  const findings = [],
    parseErrors = [];
  for (const file of files) {
    safePath(file.path);
    const sourceHash = sha256(file.content);
    const recipe = /\.(?:m?js)$/.test(file.path) ? supportedRecipe(file.content) : null;
    function add(node, ruleId, algorithm, role, reason, confidence = 'high') {
      const sf = program.getSourceFile(file.path);
      const start = node
        ? sf.getLineAndCharacterOfPosition(node.getStart(sf))
        : { line: 0, character: 0 };
      const line = start.line + 1;
      const snippet = file.content
        .split(/\r?\n/)
        .slice(Math.max(0, start.line - 1), start.line + 2)
        .join('\n')
        .slice(0, 1800);
      const status = nonRuntime(file.path)
        ? 'non-runtime'
        : ruleId === 'dependency-inventory' || confidence === 'medium'
          ? 'needs-review'
          : 'confirmed-use';
      findings.push({
        id: sha256(`${file.path}:${line}:${ruleId}:${algorithm}:${sourceHash}`).slice(0, 16),
        ruleId,
        algorithm,
        role,
        status,
        confidence,
        path: file.path,
        line,
        column: start.character + 1,
        snippet,
        sourceHash,
        reason:
          status === 'non-runtime'
            ? `${reason} Path is a test/example/fixture; assess its deployment context separately.`
            : reason,
        remediation: MIGRATION_NOTES[role],
        recipe: status === 'confirmed-use' ? recipe : null,
      });
    }
    if (file.path.endsWith('package.json')) {
      try {
        const pkg = JSON.parse(file.content);
        const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies };
        for (const dependency of ['node-rsa', 'elliptic', 'jsrsasign', 'jsonwebtoken', 'jose']) {
          if (Object.hasOwn(deps, dependency))
            add(
              null,
              'dependency-inventory',
              dependency,
              'dependency',
              'Dependency declared; runtime usage and crypto role are not established.',
              'medium',
            );
        }
      } catch {
        parseErrors.push({
          path: file.path,
          message: 'Invalid package.json; dependency inventory skipped.',
        });
      }
      continue;
    }
    const sf = program.getSourceFile(file.path);
    if (!sf) continue;
    if (sf.parseDiagnostics.length) {
      parseErrors.push({
        path: file.path,
        message: 'Source has parse errors; findings may be incomplete.',
      });
    }
    const bindings = new Map();
    const bind = (node, module, member) => {
      const symbol = checker.getSymbolAtLocation(node);
      if (symbol) bindings.set(symbol, { module, member });
    };
    const literal = (node, depth = 0) => {
      if (!node || depth > 5) return undefined;
      if (ts.isStringLiteralLike(node)) return node.text;
      if (ts.isNumericLiteral(node)) return Number(node.text);
      if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node))
        return literal(node.expression, depth + 1);
      if (ts.isObjectLiteralExpression(node)) {
        const props = Object.create(null);
        for (const p of node.properties) {
          if (
            !ts.isPropertyAssignment(p) ||
            !p.name ||
            (!ts.isIdentifier(p.name) && !ts.isStringLiteral(p.name))
          )
            return undefined;
          props[p.name.text] = literal(p.initializer, depth + 1);
        }
        return props;
      }
      if (ts.isIdentifier(node)) {
        const symbol = checker.getSymbolAtLocation(node);
        const declaration = symbol?.valueDeclaration;
        // Only immutable, locally resolved declarations are folded. No code is evaluated.
        if (
          declaration &&
          ts.isVariableDeclaration(declaration) &&
          ts.isVariableDeclarationList(declaration.parent) &&
          declaration.parent.flags & ts.NodeFlags.Const &&
          declaration.initializer &&
          ts.isStringLiteralLike(declaration.initializer)
        )
          return literal(declaration.initializer, depth + 1);
      }
      return undefined;
    };
    function collect(node) {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
        const module = node.moduleSpecifier.text;
        const clause = node.importClause;
        if (clause && !clause.isTypeOnly) {
          if (clause.name) bind(clause.name, module, '*');
          const named = clause.namedBindings;
          if (named && ts.isNamespaceImport(named)) bind(named.name, module, '*');
          else if (named)
            for (const element of named.elements)
              if (!element.isTypeOnly)
                bind(element.name, module, element.propertyName?.text ?? element.name.text);
        }
      }
      if (
        ts.isVariableDeclaration(node) &&
        node.initializer &&
        ts.isCallExpression(node.initializer) &&
        ts.isIdentifier(node.initializer.expression) &&
        node.initializer.expression.text === 'require' &&
        !checker
          .getSymbolAtLocation(node.initializer.expression)
          ?.declarations?.some(
            (d) =>
              ts.isParameter(d) ||
              ts.isVariableDeclaration(d) ||
              ts.isFunctionDeclaration(d) ||
              ts.isImportSpecifier(d),
          )
      ) {
        const module = literal(node.initializer.arguments[0]);
        if (typeof module === 'string') {
          if (ts.isIdentifier(node.name)) bind(node.name, module, '*');
          else if (ts.isObjectBindingPattern(node.name))
            for (const element of node.name.elements)
              if (ts.isIdentifier(element.name))
                bind(element.name, module, element.propertyName?.getText(sf) ?? element.name.text);
        }
      }
      ts.forEachChild(node, collect);
    }
    collect(sf);
    function reference(node) {
      if (ts.isIdentifier(node)) return bindings.get(checker.getSymbolAtLocation(node));
      if (ts.isPropertyAccessExpression(node)) {
        const base = reference(node.expression);
        if (base)
          return {
            module: base.module,
            member: base.member === '*' ? node.name.text : `${base.member}.${node.name.text}`,
          };
        if (
          ts.isIdentifier(node.expression) &&
          ['crypto', 'window', 'globalThis'].includes(node.expression.text) &&
          !checker.getSymbolAtLocation(node.expression)
        )
          return {
            module: 'web-global',
            member:
              node.expression.text === 'crypto'
                ? `subtle.${node.name.text === 'subtle' ? '' : node.name.text}`.replace(/\.$/, '')
                : node.name.text,
          };
      }
      return undefined;
    }
    function visit(node) {
      if (ts.isCallExpression(node)) {
        const ref = reference(node.expression);
        const arg = literal(node.arguments[0]);
        if (ref && ['crypto', 'node:crypto'].includes(ref.module)) {
          if (['generateKeyPair', 'generateKeyPairSync'].includes(ref.member)) {
            const entry =
              typeof arg === 'string' && Object.hasOwn(keyAlgorithms, arg.toLowerCase())
                ? keyAlgorithms[arg.toLowerCase()]
                : null;
            if (entry)
              add(
                node,
                'node-asymmetric-key',
                recipe ? (entry[0] === 'EC' ? 'ECDSA' : entry[0]) : entry[0],
                recipe ? 'signature' : entry[1],
                recipe
                  ? 'Bound Node crypto key generation in a recognized isolated signature adapter.'
                  : 'Bound Node crypto key-generation call. Consumers must be traced before selecting a replacement.',
              );
            else if (arg === undefined)
              add(
                node,
                'dynamic-key-algorithm',
                'Unresolved asymmetric algorithm',
                'key-generation',
                'The algorithm is dynamic; its value and consumers require review.',
                'medium',
              );
          }
          if (['createECDH', 'createDiffieHellman', 'getDiffieHellman'].includes(ref.member))
            add(
              node,
              'node-key-agreement',
              ref.member === 'createECDH' ? 'ECDH' : 'Diffie-Hellman',
              'key-establishment',
              'Bound Node crypto key-agreement API call.',
            );
        }
        if (
          ref &&
          ['node:crypto', 'crypto', 'web-global'].includes(ref.module) &&
          /(?:^|\.)subtle\.(?:generateKey|importKey)$/.test(ref.member)
        ) {
          const algorithmNode = /importKey$/.test(ref.member)
            ? node.arguments[2]
            : node.arguments[0];
          const algorithm = literal(algorithmNode);
          const name = typeof algorithm === 'string' ? algorithm : algorithm?.name;
          if (typeof name === 'string' && Object.hasOwn(webAlgorithms, name)) {
            const [label, role] = webAlgorithms[name];
            add(
              node,
              'webcrypto-asymmetric',
              label,
              role,
              'Bound Web Crypto asymmetric generate/import call with a statically resolved algorithm.',
            );
          } else if (name === undefined) {
            add(
              node,
              'dynamic-webcrypto-algorithm',
              'Unresolved Web Crypto algorithm',
              'key-generation',
              'The Web Crypto algorithm could not be resolved. It may be symmetric or asymmetric; inspect the value and consumers before classifying migration risk.',
              'medium',
            );
          }
        }
        if (
          ref &&
          ['jsonwebtoken', 'jose'].includes(ref.module) &&
          ['sign', 'verify'].includes(ref.member)
        ) {
          const options = literal(node.arguments[2]);
          const algorithm = options?.algorithm;
          if (typeof algorithm === 'string' && /^(RS|PS|ES)\d+$/.test(algorithm))
            add(
              node,
              'jwt-protocol-signature',
              algorithm.startsWith('ES') ? 'ECDSA (JWT)' : 'RSA (JWT)',
              'signature',
              'Bound JWT API and algorithm option. Protocol/verifier migration needs manual integration review.',
            );
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(sf);
  }
  const counts = Object.fromEntries(
    ['confirmed-use', 'needs-review', 'non-runtime'].map((status) => [
      status,
      findings.filter((f) => f.status === status).length,
    ]),
  );
  return {
    schema: REPORT_SCHEMA,
    engine: 'qshift-ast/1',
    generatedAt: new Date().toISOString(),
    source,
    coverage: {
      filesConsidered: files.length,
      filesScanned: files.length,
      skipped: [],
      truncated: false,
      ...coverage,
      parseErrors,
      scope:
        'JS/TS source and package dependency inventory; no reachability, full data-flow, certificate, binary, or transitive dependency analysis.',
    },
    findings,
    counts,
    ai: { status: 'not-requested' },
    limitation:
      'Confirmed use means a bound API call was identified. It does not prove runtime reachability, exploitability, migration priority, or a complete codebase audit.',
  };
}
