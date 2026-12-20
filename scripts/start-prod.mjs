import { resolveRuntimeEnv } from './env-config.mjs';

const summary = resolveRuntimeEnv({ defaultNodeEnv: 'production' });

for (const warning of summary.warnings) {
  console.warn(`[startup] WARN: ${warning}`);
}

if (summary.errors.length > 0) {
  for (const error of summary.errors) {
    console.error(`[startup] ERROR: ${error}`);
  }
  process.exit(1);
}

console.log(
  `[startup] Verified environment (${summary.nodeEnv}) on ${summary.isSocket ? summary.listenTarget : `${summary.host}:${summary.listenTarget}`} (ADMIN_PASSWORD=${summary.hasCustomAdminPassword ? 'custom' : 'default'}).`
);

await import('../server.js');
