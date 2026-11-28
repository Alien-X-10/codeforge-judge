const Discussion = require("../models/discussion");
const Comment = require("../models/comment");
const Problem = require("../models/problems");
const { isValidObjectId, parsePagination } = require("../utils/requestHelpers");

const createDiscussion = async (req, res) => {
    try {
        if (req.result?.isGuest) {
            return res.status(403).json({
                success: false,
                message: "Guest accounts cannot post discussions. Please create an account.",
            });
        }

        const userId = req.result._id;
        const { problemId, content } = req.body || {};

        if (!isValidObjectId(problemId)) {
            return res.status(400).json({
                success: false,
                message: "Valid Problem ID is required",
            });
        }

        if (typeof content !== "string" || !content.trim()) {
            return res.status(400).json({
                success: false,
                message: "Discussion content is required",
            });
        }

        const trimmedContent = content.trim();
        if (trimmedContent.length < 5) {
            return res.status(400).json({
                success: false,
                message: "Discussion must contain at least 5 characters",
            });
        }
        if (trimmedContent.length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Discussion cannot exceed 2000 characters",
            });
        }

        const problem = await Problem.findById(problemId).select("_id");
        if (!problem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found",
            });
        }

        const discussion = await Discussion.create({
            userId,
            problemId,
            content: trimmedContent,
        });

        const populatedDiscussion = await Discussion.findById(discussion._id)
            .populate("userId", "firstName lastName")
            .populate("problemId", "title difficulty");

        return res.status(201).json({
            success: true,
            message: "Discussion created successfully",
            discussion: populatedDiscussion,
        });
    } catch (err) {
        console.error("Create Discussion Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to create discussion",
        });
    }
};

const getProblemDiscussions = async (req, res) => {
    try {
        const { problemId } = req.params;

        if (!isValidObjectId(problemId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID",
            });
        }

        const problem = await Problem.findById(problemId).select("_id");
        if (!problem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found",
            });
        }

        const pagination = parsePagination(req.query);
        const baseQuery = Discussion.find({ problemId })
            .populate("userId", "firstName lastName")
            .sort({ createdAt: -1 });

        const attachCommentsCount = async (docs) => {
            if (!Array.isArray(docs) || docs.length === 0) return [];
            const discussionIds = docs.map((d) => d._id);
            const counts = await Comment.aggregate([
                { $match: { discussionId: { $in: discussionIds } } },
                { $group: { _id: "$discussionId", count: { $sum: 1 } } },
            ]);
            const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));
            return docs.map((d) => {
                const plain = typeof d.toObject === "function" ? d.toObject() : { ...d };
                plain.commentsCount = countMap.get(plain._id?.toString()) || 0;
                return plain;
            });
        };

        if (pagination.enabled) {
            const [rawDiscussions, total] = await Promise.all([
                baseQuery.skip(pagination.skip).limit(pagination.limit),
                Discussion.countDocuments({ problemId }),
            ]);
            const discussions = await attachCommentsCount(rawDiscussions);

            return res.status(200).json({
                success: true,
                discussions,
                page: pagination.page,
                limit: pagination.limit,
                total,
            });
        }

        const rawDiscussions = await baseQuery;
        const discussions = await attachCommentsCount(rawDiscussions);
        return res.status(200).json({
            success: true,
            discussions,
        });
    } catch (err) {
        console.error("Get Discussions Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to load discussions",
        });
    }
};

const deleteDiscussion = async (req, res) => {
    try {
        if (req.result?.isGuest) {
            return res.status(403).json({
                success: false,
                message: "Guest accounts cannot modify discussions. Please create an account.",
            });
        }

        const userId = req.result._id;
        const { discussionId } = req.params;

        if (!isValidObjectId(discussionId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid discussion ID",
            });
        }

        const discussion = await Discussion.findById(discussionId);
        if (!discussion) {
            return res.status(404).json({
                success: false,
                message: "Discussion not found",
            });
        }

        const isOwner = discussion.userId.toString() === userId.toString();
        const isAdmin = req.result?.role === "admin";
        if (!isOwner && !isAdmin) {
            return res.status(403).json({
                success: false,
                message: "You can only delete your own discussion",
            });
        }

        await Promise.all([
            Comment.deleteMany({ discussionId }),
            Discussion.findByIdAndDelete(discussionId),
        ]);

        return res.status(200).json({
            success: true,
            message: "Discussion deleted successfully",
        });
    } catch (err) {
        console.error("Delete Discussion Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to delete discussion",
        });
    }
};

module.exports = {
    createDiscussion,
    getProblemDiscussions,
    deleteDiscussion,
};
