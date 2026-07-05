import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

type PublishCliOptions = {
  access: 'public' | 'restricted';
  allowDirty: boolean;
  dryRun: boolean;
  otp?: string;
  skipCheck: boolean;
  tag?: string;
};

type PackageJson = {
  files?: string[];
  main?: string;
  name?: string;
  private?: boolean;
  style?: string;
  types?: string;
  version?: string;
};

const cwd = process.cwd();
const packageJsonPath = path.resolve(cwd, 'package.json');
const distPath = path.resolve(cwd, 'dist');

function readPackageJson(): PackageJson {
  const packageJsonContent = readFileSync(packageJsonPath, 'utf8');
  return JSON.parse(packageJsonContent) as PackageJson;
}

function resolvePathFromPackageField(fieldValue: string | undefined): string | null {
  if (fieldValue === undefined || fieldValue.trim().length === 0) {
    return null;
  }

  return path.resolve(cwd, fieldValue);
}

function runCommand(command: string, args: string[], label: string): string {
  console.log(`\n[release] ${label}`);
  console.log(`[release] > ${command} ${args.join(' ')}`.trim());

  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    stdio: ['inherit', 'pipe', 'pipe'],
  });

  if (result.stdout.trim().length > 0) {
    process.stdout.write(result.stdout);
  }

  if (result.status !== 0) {
    if (result.stderr.trim().length > 0) {
      process.stderr.write(result.stderr);
    }

    throw new Error(`${label} failed.`);
  }

  return result.stdout;
}

function parseArgs(argv: string[]): PublishCliOptions {
  const options: PublishCliOptions = {
    access: 'public',
    allowDirty: false,
    dryRun: false,
    skipCheck: false,
  };

  for (const arg of argv) {
    if (arg === '--dry-run') {
      options.dryRun = true;
      continue;
    }

    if (arg === '--skip-check') {
      options.skipCheck = true;
      continue;
    }

    if (arg === '--allow-dirty') {
      options.allowDirty = true;
      continue;
    }

    if (arg.startsWith('--tag=')) {
      options.tag = arg.slice('--tag='.length);
      continue;
    }

    if (arg.startsWith('--access=')) {
      const access = arg.slice('--access='.length);
      if (access === 'public' || access === 'restricted') {
        options.access = access;
        continue;
      }

      throw new Error(`Unsupported access value: ${access}`);
    }

    if (arg.startsWith('--otp=')) {
      options.otp = arg.slice('--otp='.length);
      continue;
    }

    throw new Error(`Unknown argument: ${arg}`);
  }

  return options;
}

function assertPublishablePackage(packageJson: PackageJson): void {
  if (packageJson.private === true) {
    throw new Error(
      'package.json is marked as private. Set "private": false before publishing to npm.'
    );
  }

  if (packageJson.name === undefined || packageJson.name.trim().length === 0) {
    throw new Error('package.json is missing a valid package name.');
  }

  if (packageJson.version === undefined || packageJson.version.trim().length === 0) {
    throw new Error('package.json is missing a valid version.');
  }

  if (packageJson.name.startsWith('@local/')) {
    console.warn(
      `[release] Warning: package name "${packageJson.name}" uses the @local scope. ` +
        'Make sure this is a real npm scope you own before publishing.'
    );
  }

  if (!packageJson.files?.includes('dist')) {
    console.warn('[release] Warning: package.json "files" does not explicitly include "dist".');
  }
}

function assertWorkingTreeClean(allowDirty: boolean): void {
  if (allowDirty) {
    return;
  }

  const output = runCommand('git', ['status', '--porcelain'], 'Checking git working tree');
  if (output.trim().length > 0) {
    throw new Error(
      'Git working tree is not clean. Commit or stash changes first, or pass --allow-dirty.'
    );
  }
}

function assertBuildOutputs(packageJson: PackageJson): void {
  if (!existsSync(distPath)) {
    throw new Error(
      'dist directory does not exist. Build step did not produce publishable artifacts.'
    );
  }

  const requiredFields: Array<[string, string | undefined]> = [
    ['main', packageJson.main],
    ['types', packageJson.types],
    ['style', packageJson.style],
  ];

  for (const [fieldName, fieldValue] of requiredFields) {
    const resolvedPath = resolvePathFromPackageField(fieldValue);
    if (resolvedPath === null) {
      continue;
    }

    if (!existsSync(resolvedPath)) {
      throw new Error(`package.json field "${fieldName}" points to a missing file: ${fieldValue}`);
    }
  }
}

function runPrePublishChecks(skipCheck: boolean): void {
  if (skipCheck) {
    runCommand('pnpm', ['build'], 'Building package');
    return;
  }

  runCommand('pnpm', ['check'], 'Running pre-publish checks');
}

function verifyNpmAuth(): void {
  runCommand('npm', ['whoami'], 'Checking npm login status');
}

function previewPackageContents(): void {
  runCommand('npm', ['pack', '--dry-run'], 'Previewing npm package contents');
}

function publishPackage(options: PublishCliOptions): void {
  const publishArgs = ['publish', '--access', options.access];

  if (options.tag !== undefined && options.tag.trim().length > 0) {
    publishArgs.push('--tag', options.tag);
  }

  if (options.otp !== undefined && options.otp.trim().length > 0) {
    publishArgs.push('--otp', options.otp);
  }

  if (options.dryRun) {
    publishArgs.push('--dry-run');
  }

  runCommand(
    'npm',
    publishArgs,
    options.dryRun ? 'Running npm publish dry-run' : 'Publishing package'
  );
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));
  const packageJson = readPackageJson();

  console.log('[release] Starting npm publish flow...');
  console.log(
    `[release] Package: ${packageJson.name ?? 'unknown'}@${packageJson.version ?? 'unknown'}`
  );

  assertPublishablePackage(packageJson);
  assertWorkingTreeClean(options.allowDirty);
  runPrePublishChecks(options.skipCheck);
  assertBuildOutputs(packageJson);
  previewPackageContents();

  if (!options.dryRun) {
    verifyNpmAuth();
  }

  publishPackage(options);
  console.log('\n[release] Done.');
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : 'Unknown publish error.';
  console.error(`\n[release] Failed: ${message}`);
  process.exitCode = 1;
}
