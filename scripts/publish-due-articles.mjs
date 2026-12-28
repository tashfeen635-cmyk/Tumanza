#!/usr/bin/env node
/**
 * Cron entry point for Phase 8 scheduled publication (NOT installed by this script).
 *
 * Calls POST /api/admin/knowledge/run-scheduled with Bearer KNOWLEDGE_CRON_TOKEN.
 * Run every 5 minutes from the VPS as user `tumanza`, only after the owner approves
 * adding KNOWLEDGE_CRON_TOKEN to the server environment:
 *
 *   *\/5 * * * * /usr/bin/node /var/www/Tumanza/scripts/publish-due-articles.mjs >> /var/log/tumanza-knowledge-cron.log 2>&1
 *
 * Environment:
 *   KNOWLEDGE_CRON_TOKEN  Required, >=16 chars, server-only secret.
 *   CRON_TARGET_URL       Optional, defaults to http://127.0.0.1:${PORT || 3000}/api/admin/knowledge/run-scheduled
 */

const token = process.env.KNOWLEDGE_CRON_TOKEN || '';
if (token.length < 16) {
  console.error('[knowledge-cron] KNOWLEDGE_CRON_TOKEN must be set (at least 16 characters).');
  process.exit(2);
}

const port = process.env.PORT || '3000';
const url = process.env.CRON_TARGET_URL || `http://127.0.0.1:${port}/api/admin/knowledge/run-scheduled`;

try {
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  const text = await response.text();
  const now = new Date().toISOString();
  if (!response.ok) {
    console.error(`[knowledge-cron] ${now} FAILED HTTP ${response.status}: ${text.slice(0, 300)}`);
    process.exit(1);
  }
  console.log(`[knowledge-cron] ${now} OK: ${text.slice(0, 400)}`);
} catch (error) {
  console.error(`[knowledge-cron] ${new Date().toISOString()} NETWORK ERROR:`, error?.message || error);
  process.exit(1);
}
