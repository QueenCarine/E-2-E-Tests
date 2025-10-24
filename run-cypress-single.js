const cypress = require("cypress");

(async () => {
  try {
    const res = await cypress.run({
      spec: "cypress/e2e/biopima.spec.js",
      headed: false,
      browser: "electron",
    });
    console.log("Cypress run result:");
    console.log(JSON.stringify(res, null, 2));
    process.exit(res.totalFailed === 0 ? 0 : 1);
  } catch (err) {
    console.error("Cypress run failed:", err);
    process.exit(2);
  }
})();
