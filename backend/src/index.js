const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

require("dotenv").config();

const connectDB = require("./config/db");
const redisClient = require("./config/redis");
const problemRouter = require("./routes/problemCreator");
const authRouter = require("./routes/userAuth");
const submitRouter = require("./routes/submit");
const discussionRouter = require("./routes/discussion");
const commentRouter = require("./routes/comment");
const adminRouter = require("./routes/admin");

const app = express();
app.disable("etag");
app.set("trust proxy", 1);

app.use(
    cors({
        origin: process.env.FRONTEND_URL || "http://localhost:5173",
        credentials: true,
    })
);

app.use(express.json());
app.use(cookieParser());

app.use("/user", authRouter);
app.use("/problem", problemRouter);
app.use("/submission", submitRouter);
app.use("/discussion", discussionRouter);
app.use("/comment", commentRouter);
app.use("/admin", adminRouter);

// Centralized error handler (e.g. malformed JSON request bodies)
app.use((err, req, res, next) => {
    if (err?.type === "entity.parse.failed") {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON payload",
        });
    }
    console.error("Unhandled Error:", err);
    return res.status(err?.status || 500).json({
        success: false,
        message: err?.message || "Internal server error",
    });
});

const InitializeConnection = async () => {
    try {
        if (!process.env.JWT_KEY) {
            throw new Error("JWT_KEY environment variable is required");
        }

        const port = process.env.PORT || 3000;
        await Promise.all([connectDB(), redisClient.connect()]);
        console.log("DB Connected");

        app.listen(port, () => {
            console.log(`Server Listening at port number : ${port}`);
        });
    } catch (err) {
        console.error("Startup Error:", err);
        process.exit(1);
    }
};

InitializeConnection();
