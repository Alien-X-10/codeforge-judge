const {
    getLanguageById,
    runJudge0Batch,
} = require("../utils/problemUtility");
const { isValidObjectId, parsePagination } = require("../utils/requestHelpers");
const Problem = require("../models/problems");
const User = require("../models/user");
const Submission = require("../models/submission");
const Discussion = require("../models/discussion");
const Comment = require("../models/comment");

const ALLOWED_PROBLEM_FIELDS = [
    "title",
    "description",
    "difficulty",
    "tags",
    "visibleTestCases",
    "hiddenTestCases",
    "startCode",
    "referenceSolution",
];

/**
 * Pick only permitted problem fields from a request body.
 */
function pickProblemFields(body = {}, { includeUndefined = false } = {}) {
    const picked = {};
    for (const field of ALLOWED_PROBLEM_FIELDS) {
        if (includeUndefined || body[field] !== undefined) {
            picked[field] = body[field];
        }
    }
    return picked;
}

/**
 * Validate reference solutions against visible test cases using Judge0 unless skipped via env.
 */
async function validateReferenceSolutions(referenceSolution, visibleTestCases) {
    if (process.env.SKIP_JUDGE0 === "true") {
        return { ok: true };
    }

    if (!Array.isArray(referenceSolution) || referenceSolution.length === 0) {
        return {
            ok: false,
            status: 400,
            body: {
                success: false,
                message: "Reference solution is required for Judge0 validation",
            },
        };
    }

    if (!Array.isArray(visibleTestCases) || visibleTestCases.length === 0) {
        return {
            ok: false,
            status: 400,
            body: {
                success: false,
                message: "Visible test cases are required for Judge0 validation",
            },
        };
    }

    for (const item of referenceSolution) {
        const { language, completeCode } = item || {};
        const languageId = getLanguageById(language);

        if (!languageId) {
            return {
                ok: false,
                status: 400,
                body: {
                    success: false,
                    message: `Unsupported language: ${language}`,
                },
            };
        }

        const submissions = visibleTestCases.map((testCase) => ({
            source_code: completeCode,
            language_id: languageId,
            stdin: testCase.input,
            expected_output: testCase.output,
        }));

        const { timedOut, results } = await runJudge0Batch(submissions);
        if (timedOut) {
            return {
                ok: false,
                status: 408,
                body: {
                    success: false,
                    message: "Judge0 timed out.",
                },
            };
        }

        const failedTest = results.find((result) => result?.status?.id !== 3);
        if (failedTest) {
            return {
                ok: false,
                status: 400,
                body: {
                    success: false,
                    message: "Reference solution failed on Judge0.",
                    judge0Result: results,
                },
            };
        }
    }

    return { ok: true };
}

const createProblem = async (req, res) => {
    try {
        const problemData = pickProblemFields(req.body, { includeUndefined: true });

        const validation = await validateReferenceSolutions(
            problemData.referenceSolution,
            problemData.visibleTestCases
        );
        if (!validation.ok) {
            return res.status(validation.status).json(validation.body);
        }

        const userProblem = await Problem.create({
            ...problemData,
            problemCreator: req.result._id,
        });

        return res.status(201).json({
            success: true,
            message: "Problem Saved Successfully",
            problem: userProblem,
        });
    } catch (err) {
        console.error("Create Problem Error:", err);
        return res.status(400).json({
            success: false,
            message: err.message || "Failed to create problem",
        });
    }
};

const updateProblem = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID",
            });
        }

        const existingProblem = await Problem.findById(id);
        if (!existingProblem) {
            return res.status(404).json({
                success: false,
                message: "Problem is not present in server",
            });
        }

        const updateData = pickProblemFields(req.body);

        if (updateData.referenceSolution !== undefined || updateData.visibleTestCases !== undefined) {
            const validation = await validateReferenceSolutions(
                updateData.referenceSolution ?? existingProblem.referenceSolution,
                updateData.visibleTestCases ?? existingProblem.visibleTestCases
            );
            if (!validation.ok) {
                return res.status(validation.status).json(validation.body);
            }
        }

        const updatedProblem = await Problem.findByIdAndUpdate(
            id,
            updateData,
            {
                runValidators: true,
                new: true,
            }
        );

        return res.status(200).json({
            success: true,
            message: "Problem updated successfully",
            problem: updatedProblem,
        });
    } catch (err) {
        console.error("Update Problem Error:", err);
        return res.status(400).json({
            success: false,
            message: err.message || "Failed to update problem",
        });
    }
};

const deleteProblem = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID",
            });
        }

        const deletedProblem = await Problem.findByIdAndDelete(id);
        if (!deletedProblem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found",
            });
        }

        const discussions = await Discussion.find({ problemId: id }).select("_id");
        const discussionIds = discussions.map((d) => d._id);

        await Promise.all([
            discussionIds.length > 0
                ? Comment.deleteMany({ discussionId: { $in: discussionIds } })
                : Promise.resolve(),
            Discussion.deleteMany({ problemId: id }),
            Submission.deleteMany({ problemId: id }),
            User.updateMany(
                {},
                {
                    $pull: {
                        problemSolved: id,
                        favoriteProblems: id,
                    },
                }
            ),
        ]);

        return res.status(200).send("Successfully Deleted");
    } catch (err) {
        console.error("Delete Problem Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to delete problem",
        });
    }
};

const getProblemById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID",
            });
        }

        const projection =
            req.result?.role === "admin"
                ? "_id title description difficulty tags visibleTestCases hiddenTestCases startCode referenceSolution"
                : "_id title description difficulty tags visibleTestCases startCode";

        const foundProblem = await Problem.findById(id).select(projection);
        if (!foundProblem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found",
            });
        }

        return res.status(200).send(foundProblem);
    } catch (err) {
        console.error("Get Problem By Id Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch problem",
        });
    }
};

const getAllProblem = async (req, res) => {
    try {
        const pagination = parsePagination(req.query);

        if (pagination.enabled) {
            const [problems, total] = await Promise.all([
                Problem.find({})
                    .select("_id title difficulty tags")
                    .skip(pagination.skip)
                    .limit(pagination.limit),
                Problem.countDocuments(),
            ]);

            return res.status(200).json({
                success: true,
                problems,
                page: pagination.page,
                limit: pagination.limit,
                total,
            });
        }

        const problems = await Problem.find({}).select("_id title difficulty tags");
        return res.status(200).send(problems);
    } catch (err) {
        console.error("Get All Problem Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch problems",
        });
    }
};

const addFavoriteProblem = async (req, res) => {
    try {
        const userId = req.result._id;
        const problemId = req.params.id;

        if (!isValidObjectId(problemId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID",
            });
        }

        const existingProblem = await Problem.findById(problemId).select("_id");
        if (!existingProblem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found",
            });
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $addToSet: { favoriteProblems: problemId } },
            { new: true }
        ).populate("favoriteProblems", "_id title difficulty tags");

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Problem added to favorites",
            favoriteProblems: updatedUser.favoriteProblems,
        });
    } catch (err) {
        console.error("Add Favorite Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to add favorite problem",
        });
    }
};

const removeFavoriteProblem = async (req, res) => {
    try {
        const userId = req.result._id;
        const problemId = req.params.id;

        if (!isValidObjectId(problemId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID",
            });
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $pull: { favoriteProblems: problemId } },
            { new: true }
        ).populate("favoriteProblems", "_id title difficulty tags");

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Problem removed from favorites",
            favoriteProblems: updatedUser.favoriteProblems,
        });
    } catch (err) {
        console.error("Remove Favorite Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to remove favorite problem",
        });
    }
};

const getFavoriteProblems = async (req, res) => {
    try {
        const userId = req.result._id;

        const user = await User.findById(userId).populate(
            "favoriteProblems",
            "_id title difficulty tags"
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.status(200).json({
            success: true,
            favoriteProblems: (user.favoriteProblems || []).filter(Boolean),
        });
    } catch (err) {
        console.error("Get Favorites Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch favorite problems",
        });
    }
};

module.exports = {
    createProblem,
    updateProblem,
    deleteProblem,
    getProblemById,
    getAllProblem,
    addFavoriteProblem,
    removeFavoriteProblem,
    getFavoriteProblems,
};
