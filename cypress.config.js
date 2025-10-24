const { defineConfig } = require("cypress");

module.exports = defineConfig({
  e2e: {
    baseUrl: process.env.BASE_URL || "https://biopima-eight.vercel.app",
    specPattern: "cypress/e2e/**/*.spec.js",
    supportFile: false,
    pageLoadTimeout: parseInt(process.env.PAGE_LOAD_TIMEOUT || "180000", 10),
    defaultCommandTimeout: parseInt(
      process.env.DEFAULT_COMMAND_TIMEOUT || "30000",
      10
    ),
    
    video: false,
    screenshotOnRunFailure: false,
    screenshotsFolder: "cypress/screenshots",
    videosFolder: "cypress/videos",
    setupNodeEvents(on, config) {
      return config;
    },
  },
});
