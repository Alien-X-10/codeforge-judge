const Submission = require("../models/submission");
const { isValidObjectId, parsePagination } = require("../utils/requestHelpers");

const getAllSubmissions = async (req, res) => {
    try {
        const pagination = parsePagination(req.query);
        const baseQuery = Submission.find({})
            .populate("userId", "firstName lastName emailId")
            .populate("problemId", "title difficulty")
            .sort({ createdAt: -1 })
            .select("-code -errorMessage -updatedAt -__v");

        if (pagination.enabled) {
            const [submissions, total] = await Promise.all([
                baseQuery.skip(pagination.skip).limit(pagination.limit),
                Submission.countDocuments(),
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
            total: submissions.length,
        });
    } catch (err) {
        console.error("Get All Submissions Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to load submissions",
        });
    }
};

const getAdminSubmissionDetails = async (req, res) => {
    try {
        const { submissionId } = req.params;

        if (!isValidObjectId(submissionId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid submission ID",
            });
        }

        const submission = await Submission.findById(submissionId)
            .populate("userId", "firstName lastName emailId")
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
        console.error("ADMIN SUBMISSION DETAILS ERROR:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to load submission details",
        });
    }
};

module.exports = {
    getAllSubmissions,
    getAdminSubmissionDetails,
};
