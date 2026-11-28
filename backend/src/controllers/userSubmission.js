const Problem = require("../models/problems");
const Submission = require("../models/submission");
const User = require("../models/user");
const {
    normalizeLanguage,
    getLanguageById,
    runJudge0Batch,
    mapJudge0Status,
    determineSubmissionStatus,
    extractJudge0Error,
} = require("../utils/problemUtility");
const { isValidObjectId, parsePagination } = require("../utils/requestHelpers");

const submitCode = async (req, res) => {
    try {
        const userId = req.result._id;
        const problemId = req.params.id;
        const { code, language } = req.body || {};

        if (!isValidObjectId(problemId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID",
            });
        }

        if (typeof code !== "string" || !code || typeof language !== "string" || !language) {
            return res.status(400).json({
                success: false,
                message: "Some Field Missing",
            });
        }

        const normalizedLanguage = normalizeLanguage(language);
        const languageId = getLanguageById(language);
        if (!normalizedLanguage || !languageId) {
            return res.status(400).json({
                success: false,
                message: "Unsupported language",
            });
        }

        const problem = await Problem.findById(problemId).select("hiddenTestCases");
        if (!problem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found",
            });
        }

        if (!problem.hiddenTestCases || problem.hiddenTestCases.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Problem has no hidden test cases configured",
            });
        }

        const submissionResult = await Submission.create({
            userId,
            problemId,
            code,
            language: normalizedLanguage,
            status: "pending",
            testCasesTotal: problem.hiddenTestCases.length,
            ...(req.result?.isGuest && req.result?.expiresAt
                ? { expiresAt: req.result.expiresAt }
                : {}),
        });

        const submissions = problem.hiddenTestCases.map((testcase) => ({
            source_code: code,
            language_id: languageId,
            stdin: testcase.input,
            expected_output: testcase.output,
        }));

        const { timedOut, results: testResult } = await runJudge0Batch(submissions);

        if (timedOut) {
            await Submission.findByIdAndUpdate(
                submissionResult._id,
                {
                    status: "error",
                    errorMessage: "Judge0 timed out",
                },
                { runValidators: true }
            );

            return res.status(408).json({
                success: false,
                message: "Judge0 timed out",
            });
        }

        const status = determineSubmissionStatus(testResult);
        const testCasesPassed = testResult.filter((result) => result?.status?.id === 3).length;
        const runtime = Math.max(
            0,
            ...testResult.map((result) => Number(result?.time || 0) * 1000)
        );
        const memory = Math.max(
            0,
            ...testResult.map((result) => Number(result?.memory || 0))
        );
        const errorMessage = extractJudge0Error(testResult);

        const updatedSubmission = await Submission.findByIdAndUpdate(
            submissionResult._id,
            {
                status,
                runtime,
                memory,
                testCasesPassed,
                errorMessage,
            },
            {
                new: true,
                runValidators: true,
            }
        );

        if (updatedSubmission.status === "accepted") {
            await User.findByIdAndUpdate(userId, {
                $addToSet: { problemSolved: problemId },
            });
        }

        return res.status(200).json({
            success: true,
            status: updatedSubmission.status,
            submission: updatedSubmission,
            result: testResult,
        });
    } catch (err) {
        console.error("SUBMIT CODE ERROR:", err);
        return res.status(500).json({
            success: false,
            message: err.message || "Failed to submit code",
        });
    }
};

const runCode = async (req, res) => {
    try {
        const problemId = req.params.id;
        const { code, language } = req.body || {};

        if (!isValidObjectId(problemId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID",
            });
        }

        if (typeof code !== "string" || !code || typeof language !== "string" || !language) {
            return res.status(400).json({
                success: false,
                message: "Some Field Missing",
            });
        }

        const problem = await Problem.findById(problemId).select("visibleTestCases");
        if (!problem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found",
            });
        }

        if (!problem.visibleTestCases || problem.visibleTestCases.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Problem has no visible test cases configured",
            });
        }

        const languageId = getLanguageById(language);
        if (!languageId) {
            return res.status(400).json({
                success: false,
                message: "Unsupported language",
            });
        }

        const submissions = problem.visibleTestCases.map((testcase) => ({
            source_code: code,
            language_id: languageId,
            stdin: testcase.input,
            expected_output: testcase.output,
        }));

        const { timedOut, results: testResult } = await runJudge0Batch(submissions);
        if (timedOut) {
            return res.status(408).json({
                success: false,
                message: "Judge0 timed out",
            });
        }

        const testCasesPassed = testResult.filter((result) => result?.status?.id === 3).length;
        const testCasesTotal = testResult.length;

        return res.status(200).json({
            success: true,
            testCasesPassed,
            testCasesTotal,
            result: testResult,
        });
    } catch (err) {
        console.error("RUN CODE ERROR:", err);
        return res.status(500).json({
            success: false,
            message: err.message || "Failed to run code",
        });
    }
};

const runCustomCode = async (req, res) => {
    try {
        const problemId = req.params.id;
        const { code, language, input } = req.body || {};

        if (!isValidObjectId(problemId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID",
            });
        }

        if (typeof code !== "string" || !code || typeof language !== "string" || !language) {
            return res.status(400).json({
                success: false,
                message: "Some Field Missing",
            });
        }

        const customInput = typeof input === "string" ? input : "";

        const problem = await Problem.findById(problemId).select("_id");
        if (!problem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found",
            });
        }

        const languageId = getLanguageById(language);
        if (!languageId) {
            return res.status(400).json({
                success: false,
                message: "Unsupported language",
            });
        }

        const submission = {
            source_code: code,
            language_id: languageId,
            stdin: customInput,
        };

        const { timedOut, results } = await runJudge0Batch([submission]);
        if (timedOut) {
            return res.status(408).json({
                success: false,
                message: "Judge0 timed out",
            });
        }

        const testResult = results[0] || {};
        const status = mapJudge0Status(testResult.status?.id);
        const errorMessage = extractJudge0Error([testResult]);
        const runtime = Number(testResult.time || 0) * 1000;
        const memory = testResult.memory || 0;

        return res.status(200).json({
            success: true,
            status,
            output: testResult.stdout || "",
            error: errorMessage,
            runtime,
            memory,
        });
    } catch (err) {
        console.error("CUSTOM CODE ERROR:", err);
        return res.status(500).json({
            success: false,
            message: err.message || "Failed to run custom code",
        });
    }
};

const getMySubmissions = async (req, res) => {
    try {
        const userId = req.result._id;
        const pagination = parsePagination(req.query);

        const baseQuery = Submission.find({ userId })
            .sort({ createdAt: -1 })
            .select("-code -errorMessage -userId -updatedAt -__v")
            .populate("problemId", "title difficulty");

        if (pagination.enabled) {
            const [submissions, total] = await Promise.all([
                baseQuery.skip(pagination.skip).limit(pagination.limit),
                Submission.countDocuments({ userId }),
            ]);

            return res.status(200).json({
                success: true,
                submissions,
                page: pagination.page,
                limit: pagination.limit,
                total,
            });
        }

        const submissions = await baseQuery;
        return res.status(200).json({
            success: true,
            submissions,
        });
    } catch (err) {
        console.error("GET MY SUBMISSIONS ERROR:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to load submissions",
        });
    }
};

const getSubmissionDetails = async (req, res) => {
    try {
        const { submissionId } = req.params;
        const userId = req.result._id;

        if (!isValidObjectId(submissionId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid submission ID",
            });
        }

        const submission = await Submission.findOne({
            _id: submissionId,
            userId,
        })
            .select("-__v")
            .populate("problemId", "title difficulty");

        if (!submission) {
            return res.status(404).json({
                success: false,
                message: "Submission not found",
            });
        }

        return res.status(200).json({
            success: true,
            submission,
        });
    } catch (err) {
        console.error("GET SUBMISSION DETAILS ERROR:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to load submission details",
        });
    }
};

const getSolvedProblems = async (req, res) => {
    try {
        await req.result.populate("problemSolved");

        const validProblems = (req.result.problemSolved || []).filter(
            (problem) => problem && problem._id
        );

        const solvedProblems = [
            ...new Map(
                validProblems.map((problem) => [
                    problem._id.toString(),
                    {
                        _id: problem._id,
                        title: problem.title,
                        difficulty: problem.difficulty,
                    },
                ])
            ).values(),
        ];

        return res.status(200).json({
            success: true,
            solvedProblems,
        });
    } catch (err) {
        console.error("GET SOLVED PROBLEMS ERROR:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to load solved problems",
        });
    }
};

module.exports = {
    submitCode,
    runCode,
    runCustomCode,
    getMySubmissions,
    getSubmissionDetails,
    getSolvedProblems,
};
