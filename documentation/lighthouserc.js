/**
 * Lighthouse CI Configuration (Deprecated)
 * 
 * This file is no longer used by the CI pipeline.
 * Performance audits are performed manually via Chrome DevTools.
 */
/**
 * Lighthouse CI Configuration (Deprecated)
 * 
 * This file is no longer used by the CI pipeline.
 * Performance audits are performed manually via Chrome DevTools.
 */
module.exports = {
  ci: {
    assert: {
      preset: "lighthouse:no-pwa",
    },
  },
};