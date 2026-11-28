const mongoose = require("mongoose");

async function main() {
    try {
        await mongoose.connect(
            process.env.DB_CONNECT_STRING
        );

        console.log("✅ MongoDB Connected");

    } catch (err) {
        console.error("MongoDB Error:");
        console.error(err);

        throw err;
    }
}

module.exports = main;