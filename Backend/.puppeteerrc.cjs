const { join } = require("path")

/**
 * Keep the downloaded Chrome inside the project folder so that it is present
 * both at build time and at runtime on hosts like Render.
 */
module.exports = {
    cacheDirectory: join(__dirname, ".cache", "puppeteer")
}
