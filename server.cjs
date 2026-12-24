// Start file for Hostinger's Node.js hosting.
// Hostinger loads the start file with require(). require() cannot load an ES module
// (scripts/preview.mjs) on Node 18 or 20, so the app crashed before it logged anything
// and the site answered 503. A CommonJS file can still load it with import().
import("./scripts/preview.mjs").catch((error) => {
  console.error("GadgetBaba frontend failed to start:", error);
  process.exit(1);
});
