import { readdir, readFile, realpath, lstat } from 'node:fs/promises';
import path from 'node:path';
import { codeFile, ignoredPath, safePath, sha256 } from './scanner.mjs';

export const MAX_FILE_BYTES = 200_000;
export function parseRepository(value) {
  const raw = value.startsWith('https://') ? new URL(value) : null;
  if (
    raw &&
    (raw.origin !== 'https://github.com' || raw.username || raw.password || raw.search || raw.hash)
  )
    throw new Error('Use a plain https://github.com/owner/repo URL.');
  const parts = (raw ? raw.pathname.replace(/^\//, '') : value)
    .replace(/\/$/, '')
    .replace(/\.git$/, '')
    .split('/');
  if (
    parts.length !== 2 ||
    !/^[a-z\d][a-z\d-]{0,38}$/i.test(parts[0]) ||
    !/^[\w.-]{1,100}$/.test(parts[1]) ||
    ['.', '..'].includes(parts[1])
  )
    throw new Error('Repository must be owner/repo or its GitHub HTTPS URL.');
  return { owner: parts[0], repo: parts[1] };
}
export function githubClient({ token = process.env.GITHUB_TOKEN, fetcher = fetch } = {}) {
  if (token && !/^[\w.-]+$/.test(token)) throw new Error('GitHub token has an invalid format.');
  return async function request(method, route, body) {
    if (!route.startsWith('/repos/') && route !== '/user')
      throw new Error('Unsupported GitHub API route.');
    const response = await fetcher(`https://api.github.com${route}`, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        'Content-Type': 'application/json',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await boundedText(response, 12_000_000);
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error('GitHub returned an invalid JSON response.');
    }
    if (!response.ok) {
      const error = new Error(
        `GitHub HTTP ${response.status}: ${String(data.message ?? 'request failed').slice(0, 250)}`,
      );
      error.status = response.status;
      throw error;
    }
    return data;
  };
}
async function boundedText(response, max) {
  if (Number(response.headers.get('content-length')) > max)
    throw new Error('Response exceeds the configured size limit.');
  const reader = response.body?.getReader();
  if (!reader) return '';
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) throw new Error('Response exceeds the configured size limit.');
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  return Buffer.concat(chunks).toString('utf8');
}
export async function githubSnapshot(value, { limit = 40, api = githubClient() } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 200)
    throw new Error('File limit must be 1–200.');
  const { owner, repo } = parseRepository(value),
    base = `/repos/${owner}/${repo}`;
  const metadata = await api('GET', base);
  const branch = metadata.default_branch;
  const commit = await api('GET', `${base}/commits/${encodeURIComponent(branch)}`);
  if (!/^[a-f\d]{40}$/i.test(commit.sha)) throw new Error('GitHub commit SHA missing.');
  const tree = await api('GET', `${base}/git/trees/${commit.sha}?recursive=1`);
  const candidates = tree.tree
    .filter(
      (entry) =>
        entry.type === 'blob' &&
        entry.mode === '100644' &&
        !ignoredPath(entry.path) &&
        (codeFile(entry.path) || /(?:^|\/)package\.json$/.test(entry.path)),
    )
    .sort((a, b) => a.path.localeCompare(b.path));
  // Executable JS is source too; reading never invokes its executable bit.
  const executableCandidates = tree.tree.filter(
    (entry) =>
      entry.type === 'blob' &&
      entry.mode === '100755' &&
      !ignoredPath(entry.path) &&
      codeFile(entry.path),
  );
  candidates.push(...executableCandidates);
  candidates.sort((a, b) => a.path.localeCompare(b.path));
  const files = [],
    skipped = [];
  for (const entry of candidates) {
    if (files.length >= limit) {
      skipped.push({ path: entry.path, reason: 'file-limit' });
      continue;
    }
    if (entry.size > MAX_FILE_BYTES) {
      skipped.push({ path: entry.path, reason: 'size-limit' });
      continue;
    }
    safePath(entry.path);
    const blob = await api('GET', `${base}/git/blobs/${entry.sha}`);
    if (blob.encoding !== 'base64' || blob.size > MAX_FILE_BYTES)
      throw new Error('Unsupported or oversized GitHub blob.');
    const content = Buffer.from(blob.content, 'base64').toString('utf8');
    if (Buffer.byteLength(content) > MAX_FILE_BYTES || content.includes('\0')) {
      skipped.push({ path: entry.path, reason: 'binary-or-oversized' });
      continue;
    }
    files.push({ path: entry.path, content, blobSha: entry.sha });
  }
  for (const entry of tree.tree) {
    if (
      entry.mode === '120000' &&
      !ignoredPath(entry.path) &&
      (codeFile(entry.path) || /(?:^|\/)package\.json$/.test(entry.path))
    )
      skipped.push({ path: entry.path, reason: 'symlink' });
    if (entry.type === 'commit' && !ignoredPath(entry.path))
      skipped.push({ path: entry.path, reason: 'submodule-not-traversed' });
  }
  return {
    files,
    source: { kind: 'github', label: `${owner}/${repo}`, owner, repo, branch, commit: commit.sha },
    coverage: {
      filesConsidered: candidates.length,
      filesScanned: files.length,
      skipped,
      truncated: Boolean(tree.truncated || skipped.length),
      maxFiles: limit,
      maxFileBytes: MAX_FILE_BYTES,
    },
  };
}
export async function readWithin(root, relative) {
  safePath(relative);
  const realRoot = await realpath(root),
    target = path.join(realRoot, relative);
  // Refuse every symlinked component, including symlinked parent directories.
  let walk = realRoot;
  for (const part of relative.split('/')) {
    walk = path.join(walk, part);
    if ((await lstat(walk)).isSymbolicLink()) throw new Error('Symlinks are not followed.');
  }
  const resolved = await realpath(target);
  if (!resolved.startsWith(realRoot + path.sep)) throw new Error('Path escapes the checkout.');
  const stat = await lstat(resolved);
  if (!stat.isFile() || stat.size > MAX_FILE_BYTES)
    throw new Error('Source is not a bounded regular file.');
  return readFile(resolved, 'utf8');
}
export async function localSnapshot(root, { limit = 500 } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 5000)
    throw new Error('Local file limit must be 1–5000.');
  const resolved = await realpath(root),
    candidates = [],
    skipped = [];
  let entriesSeen = 0;
  async function walk(directory, prefix = '', depth = 0) {
    if (depth > 30 || entriesSeen > 20000) {
      skipped.push({ path: prefix || '(root)', reason: 'directory-limit' });
      return;
    }
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      entriesSeen++;
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (ignoredPath(relative)) continue;
      if (entry.isSymbolicLink()) {
        skipped.push({ path: relative, reason: 'symlink' });
        continue;
      }
      if (entry.isDirectory()) await walk(path.join(directory, entry.name), relative, depth + 1);
      else if (entry.isFile() && (codeFile(relative) || entry.name === 'package.json'))
        candidates.push(relative);
      if (entriesSeen > 20000) break;
    }
  }
  await walk(resolved);
  const files = [];
  for (const relative of candidates.sort()) {
    if (files.length >= limit) {
      skipped.push({ path: relative, reason: 'file-limit' });
      continue;
    }
    try {
      const content = await readWithin(resolved, relative);
      if (content.includes('\0')) {
        skipped.push({ path: relative, reason: 'binary' });
        continue;
      }
      files.push({ path: relative, content });
    } catch {
      skipped.push({ path: relative, reason: 'unreadable-oversized-or-symlink' });
    }
  }
  return {
    files,
    source: {
      kind: 'local',
      label: path.basename(resolved),
      snapshot: sha256(files.map((f) => `${f.path}:${sha256(f.content)}`).join('\n')),
    },
    coverage: {
      filesConsidered: candidates.length,
      filesScanned: files.length,
      skipped,
      truncated: Boolean(skipped.length),
      maxFiles: limit,
      maxFileBytes: MAX_FILE_BYTES,
    },
  };
}
export async function sourceAtReport(report, relative, { root, api = githubClient() } = {}) {
  safePath(relative);
  if (report.source.kind === 'local') {
    if (!root) throw new Error('A local report requires --root explicitly when preparing a patch.');
    return readWithin(root, relative);
  }
  if (report.source.kind !== 'github' || !/^[a-f\d]{40}$/i.test(report.source.commit))
    throw new Error('Unsupported source snapshot.');
  const { owner, repo } = parseRepository(`${report.source.owner}/${report.source.repo}`);
  const data = await api(
    'GET',
    `/repos/${owner}/${repo}/contents/${relative.split('/').map(encodeURIComponent).join('/')}?ref=${report.source.commit}`,
  );
  if (data.encoding !== 'base64' || data.size > MAX_FILE_BYTES)
    throw new Error('Unsupported or oversized source.');
  const content = Buffer.from(data.content, 'base64').toString('utf8');
  if (Buffer.byteLength(content) > MAX_FILE_BYTES) throw new Error('Oversized source.');
  return content;
}
