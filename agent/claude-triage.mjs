import { execFile } from 'node:child_process';
import { constants } from 'node:fs';
import { access } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';

async function findClaude() {
  const windows = process.platform === 'win32';
  const search = (process.env.PATH ?? '')
    .split(path.delimiter)
    .filter((entry) => path.isAbsolute(entry));
  search.push(path.join(homedir(), '.local', 'bin'));
  for (const directory of search) {
    const candidates = windows
      ? [
          path.join(directory, 'claude.exe'),
          path.join(directory, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'),
        ]
      : [path.join(directory, 'claude')];
    for (const candidate of candidates) {
      try {
        await access(candidate, constants.X_OK);
        return candidate;
      } catch {
        // Check the next installation location. Windows runs the binary directly.
      }
    }
  }
  throw new Error('Claude Code was not found. Install the official CLI and run claude auth login.');
}

function runClaude(executable, args, input) {
  // Keep the paths Claude needs for its saved login. Leave provider overrides
  // and unrelated credentials in the parent process.
  const names = new Set([
    'PATH',
    'HOME',
    'USERPROFILE',
    'HOMEDRIVE',
    'HOMEPATH',
    'APPDATA',
    'LOCALAPPDATA',
    'SYSTEMROOT',
    'WINDIR',
    'COMSPEC',
    'PATHEXT',
    'TMP',
    'TEMP',
    'TMPDIR',
    'LANG',
    'LC_ALL',
    'XDG_CONFIG_HOME',
    'CLAUDE_CONFIG_DIR',
    'CLAUDE_CODE_GIT_BASH_PATH',
  ]);
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => names.has(key.toUpperCase())),
  );
  return new Promise((resolve, reject) => {
    const child = execFile(
      executable,
      args,
      {
        env,
        cwd: tmpdir(),
        shell: false,
        windowsHide: true,
        timeout: input === undefined ? 15_000 : 120_000,
        maxBuffer: 1_000_000,
      },
      (error, stdout) => {
        if (!error) return resolve(stdout);
        // Child output can contain account identifiers or excerpts.
        if (error.killed) return reject(new Error('Claude Code timed out.'));
        if (input === undefined) {
          return reject(
            new Error(
              'Claude Code sign-in could not be verified. Run claude auth status and sign in with your Claude subscription.',
            ),
          );
        }
        return reject(
          new Error(
            'Claude Code triage failed. Check your Claude sign-in, plan limits, and CLI version.',
          ),
        );
      },
    );
    child.stdin.on('error', () => {}); // The child may exit before consuming stdin.
    child.stdin.end(input);
  });
}

export async function assessWithClaude(
  { instructions, input, schema, model },
  { resolveClaude = findClaude, run = runClaude } = {},
) {
  const executable = await resolveClaude();
  let auth;
  try {
    auth = JSON.parse(await run(executable, ['auth', 'status', '--json']));
  } catch {
    throw new Error(
      'Claude Code sign-in could not be verified. Run claude auth login and choose your Claude subscription.',
    );
  }
  if (
    auth?.loggedIn !== true ||
    auth.authMethod !== 'claude.ai' ||
    auth.apiProvider !== 'firstParty'
  ) {
    throw new Error(
      'Claude triage requires a Claude subscription sign-in. Run claude auth login and choose your Claude account.',
    );
  }

  const stdout = await run(
    executable,
    [
      '--print',
      '--restricted',
      '--tools',
      '',
      '--disallowedTools',
      'mcp__*',
      '--strict-mcp-config',
      '--no-chrome',
      '--no-session-persistence',
      '--output-format',
      'json',
      '--json-schema',
      JSON.stringify(schema),
      '--system-prompt',
      instructions,
      ...(model ? ['--model', model] : []),
    ],
    input,
  );
  let result;
  try {
    result = JSON.parse(stdout);
  } catch {
    throw new Error('Claude Code returned invalid JSON.');
  }
  if (
    result?.type !== 'result' ||
    result.subtype !== 'success' ||
    result.is_error !== false ||
    !result.structured_output
  ) {
    throw new Error('Claude Code returned no completed structured assessment.');
  }
  const reportedModel = Object.keys(result.modelUsage ?? {})[0];
  return { assessment: result.structured_output, model: model || reportedModel };
}
