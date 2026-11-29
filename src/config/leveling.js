// Global kill switch for the leveling/XP system.
// Disabled by default; set LEVELING_ENABLED=true to turn it back on.

const ENABLED_VALUES = new Set(['true', '1', 'yes', 'on']);

export function isLevelingGloballyEnabled() {
  return ENABLED_VALUES.has(String(process.env.LEVELING_ENABLED ?? 'false').trim().toLowerCase());
}
