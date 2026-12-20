import { resolveRuntimeEnv } from './env-config.mjs';

const summary = resolveRuntimeEnv();

console.log('=== Production Environment Verification ===');
console.log(`Node.js      : v${summary.nodeVersion}`);
console.log(`NODE_ENV     : ${summary.nodeEnv}`);
console.log(`HOST         : ${summary.host}`);
console.log(`Listen (${summary.portVarName}) : ${summary.listenTarget}`);
console.log(`.env file    : ${summary.envFilePresent ? 'present' : 'not present (using process environment)'}`);
console.log(`ADMIN_PASSWORD : ${summary.hasCustomAdminPassword ? 'configured (hidden)' : 'not set (default fallback active)'}`);

for (const warning of summary.warnings) {
  console.warn(`WARN: ${warning}`);
}

if (summary.errors.length > 0) {
  for (const error of summary.errors) {
    console.error(`ERROR: ${error}`);
  }
  process.exit(1);
}

console.log('Environment verification passed.');
