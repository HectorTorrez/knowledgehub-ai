import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';

const root = process.cwd();
const schemaPath = resolve(root, 'prisma/schema.prisma');
const configPath = resolve(root, 'prisma.config.ts');
const generatedClientPath = resolve(root, 'src/generated/prisma/client.ts');

function needsGenerate() {
  if (!existsSync(generatedClientPath)) {
    return true;
  }

  const generatedMtime = statSync(generatedClientPath).mtimeMs;
  const schemaMtime = statSync(schemaPath).mtimeMs;
  const configMtime = existsSync(configPath) ? statSync(configPath).mtimeMs : 0;

  return schemaMtime > generatedMtime || configMtime > generatedMtime;
}

if (needsGenerate()) {
  execFileSync('pnpm', ['exec', 'prisma', 'generate'], {
    cwd: root,
    stdio: 'inherit',
  });
}
