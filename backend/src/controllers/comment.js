const Comment = require("../models/comment");
const Discussion = require("../models/discussion");
const { isValidObjectId, parsePagination } = require("../utils/requestHelpers");

const createComment = async (req, res) => {
    try {
        if (req.result?.isGuest) {
            return res.status(403).json({
                success: false,
                message: "Guest accounts cannot post comments. Please create an account.",
            });
        }

        const userId = req.result._id;
        const { discussionId, content } = req.body || {};

        if (!isValidObjectId(discussionId)) {
            return res.status(400).json({
                success: false,
                message: "Valid Discussion ID is required",
            });
        }

        if (typeof content !== "string" || !content.trim()) {
            return res.status(400).json({
                success: false,
                message: "Comment content is required",
            });
        }

        const trimmedContent = content.trim();
        if (trimmedContent.length > 1000) {
            return res.status(400).json({
                success: false,
                message: "Comment cannot exceed 1000 characters",
            });
        }

        const discussion = await Discussion.findById(discussionId).select("_id");
        if (!discussion) {
            return res.status(404).json({
                success: false,
                message: "Discussion not found",
            });
        }

        const comment = await Comment.create({
            discussionId,
            userId,
            content: trimmedContent,
        });

        const populatedComment = await Comment.findById(comment._id).populate(
            "userId",
            "firstName lastName"
        );

        return res.status(201).json({
            success: true,
            message: "Comment created successfully",
            comment: populatedComment,
        });
    } catch (err) {
        console.error("Create Comment Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to create comment",
        });
    }
};

const getDiscussionComments = async (req, res) => {
    try {
        const { discussionId } = req.params;

        if (!isValidObjectId(discussionId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid discussion ID",
            });
        }

        const discussion = await Discussion.findById(discussionId).select("_id");
        if (!discussion) {
            return res.status(404).json({
                success: false,
                message: "Discussion not found",
            });
        }

        const pagination = parsePagination(req.query);
        const baseQuery = Comment.find({ discussionId })
            .populate("userId", "firstName lastName")
            .sort({ createdAt: 1 });

        if (pagination.enabled) {
            const [comments, total] = await Promise.all([
                baseQuery.skip(pagination.skip).limit(pagination.limit),
                Comment.countDocuments({ discussionId }),
            ]);

            return res.status(200).json({
                success: true,
                comments,
                page: pagination.page,
                limit: pagination.limit,
                total,
            });
        }

        const comments = await baseQuery;
        return res.status(200).json({
            success: true,
            comments,
        });
    } catch (err) {
        console.error("Get Comments Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to load comments",
        });
    }
};

const deleteComment = async (req, res) => {
    try {
        if (req.result?.isGuest) {
            return res.status(403).json({
                success: false,
                message: "Guest accounts cannot modify comments. Please create an account.",
            });
        }

        const userId = req.result._id;
        const { commentId } = req.params;

        if (!isValidObjectId(commentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid comment ID",
            });
        }

        const comment = await Comment.findById(commentId);
        if (!comment) {
            return res.status(404).json({
                success: false,
                message: "Comment not found",
            });
        }

        const isOwner = comment.userId.toString() === userId.toString();
        const isAdmin = req.result?.role === "admin";
        if (!isOwner && !isAdmin) {
            return res.status(403).json({
                success: false,
                message: "You can only delete your own comment",
            });
        }

        await Comment.findByIdAndDelete(commentId);

        return res.status(200).json({
            success: true,
            message: "Comment deleted successfully",
        });
    } catch (err) {
        console.error("Delete Comment Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to delete comment",
        });
    }
};

module.exports = {
    createComment,
    getDiscussionComments,
    deleteComment,
};
