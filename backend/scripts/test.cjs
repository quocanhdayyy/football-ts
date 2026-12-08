// Run sequentially: API suites temporarily activate their own test configs.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { scripts } = require('../package.json');

const args = process.argv.slice(2);
const mode = args[0];
if (args.length > 1 || (mode && !['--v3', '--unit', '--integration'].includes(mode))) {
  throw new Error('Usage: node scripts/test.cjs [--v3 | --unit | --integration]');
}

// Discover individual suites from package.json; aggregate commands have no test path.
const suites = Object.entries(scripts).flatMap(([name, command]) => {
  const group = /tests\/(unit|integration)\//.exec(command)?.[1];
  return name.startsWith('test:') && group ? [{ name, group }] : [];
}).filter(({ name, group }) => !mode
  || (mode === '--v3' ? name.startsWith('test:matching-v3') : group === mode.slice(2)));

// Last-admin scenarios must run before any other suite creates user fixtures.
suites.sort((a, b) => Number(b.name === 'test:admin-protection') - Number(a.name === 'test:admin-protection'));
if (!suites.length) throw new Error('No test suites match the requested group.');

// npm sets npm_execpath when these suites are started via "npm run". Calling the
// JS entry point through node avoids the Windows EINVAL thrown when spawning a
// .cmd shim directly (Node 18.20+/20.12+ security change).
const npmCli = process.env.npm_execpath;
const command = npmCli ? process.execPath : 'npm';
const prefix = npmCli ? [npmCli] : [];
const shell = !npmCli && process.platform === 'win32';

for (const { name } of suites) {
  const result = spawnSync(command, [...prefix, 'run', name], {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'inherit',
    shell,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exitCode = result.status || 1;
    break;
  }
}
