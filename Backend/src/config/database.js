const mongoose = require("mongoose")
const { getEnv } = require("./env")

/**
 * Connects to MongoDB. Rejects on failure so the caller (server.js) can abort
 * startup instead of running an API that cannot reach its database.
 */
async function connectToDB() {
    await mongoose.connect(getEnv().MONGO_URI, { serverSelectionTimeoutMS: 10000 })
    console.log("Connected to Database")
}

module.exports = connectToDB
