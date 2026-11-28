const express = require('express');
const submitRouter = express.Router();
const userMiddleware = require("../middleware/userMiddleware");
const { executionRateLimiter } = require("../middleware/rateLimiter");
const {
    submitCode,
    runCode,
    runCustomCode,
    getMySubmissions,
    getSubmissionDetails,
    getSolvedProblems
} = require("../controllers/userSubmission");


submitRouter.post("/submit/:id", userMiddleware, executionRateLimiter, submitCode);

submitRouter.post("/run/:id", userMiddleware, executionRateLimiter, runCode);

submitRouter.get(
    "/solved-problems",
    userMiddleware,
    getSolvedProblems
);

submitRouter.get("/my", userMiddleware, getMySubmissions);

submitRouter.get("/:submissionId", userMiddleware, getSubmissionDetails);

submitRouter.post('/run-custom/:id', userMiddleware, executionRateLimiter, runCustomCode);


module.exports = submitRouter;
