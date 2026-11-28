const User = require("../models/user");
const Submission = require("../models/submission");
const Discussion = require("../models/discussion");
const Comment = require("../models/comment");
const { isValidObjectId, parsePagination } = require("../utils/requestHelpers");

/**
 * Aggregate total and accepted submission counts grouped by userId.
 */
async function getSubmissionStatsMap(userIds) {
    if (!Array.isArray(userIds) || userIds.length === 0) {
        return new Map();
    }

    const statsRows = await Submission.aggregate([
        { $match: { userId: { $in: userIds } } },
        {
            $group: {
                _id: "$userId",
                submissionCount: { $sum: 1 },
                acceptedCount: {
                    $sum: {
                        $cond: [{ $eq: ["$status", "accepted"] }, 1, 0],
                    },
                },
            },
        },
    ]);

    const statsMap = new Map();
    for (const row of statsRows) {
        const submissionCount = row.submissionCount || 0;
        const acceptedCount = row.acceptedCount || 0;
        const acceptanceRate =
            submissionCount > 0 ? Math.round((acceptedCount / submissionCount) * 100) : 0;
        statsMap.set(row._id.toString(), { submissionCount, acceptanceRate });
    }
    return statsMap;
}

/**
 * Format a user document into the admin API response shape.
 */
function formatAdminUser(user, stats = { submissionCount: 0, acceptanceRate: 0 }) {
    return {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        emailId: user.emailId,
        age: user.age,
        role: user.role,
        status: user.status || "active",
        isGuest: Boolean(user.isGuest),
        solvedCount: user.problemSolved?.length || 0,
        favoriteCount: user.favoriteProblems?.length || 0,
        submissionCount: stats.submissionCount,
        acceptanceRate: stats.acceptanceRate,
        createdAt: user.createdAt,
    };
}

const getAllUsers = async (req, res) => {
    try {
        const pagination = parsePagination(req.query);
        const baseQuery = User.find({})
            .select("_id firstName lastName emailId age role status isGuest problemSolved favoriteProblems createdAt")
            .sort({ createdAt: -1 });

        const [users, totalCount] = pagination.enabled
            ? await Promise.all([
                baseQuery.skip(pagination.skip).limit(pagination.limit),
                User.countDocuments(),
            ])
            : [await baseQuery, null];

        const userIds = users.map((u) => u._id).filter(Boolean);
        const statsMap = await getSubmissionStatsMap(userIds);

        const formattedUsers = users.map((user) =>
            formatAdminUser(user, statsMap.get(user._id?.toString()))
        );

        const response = {
            success: true,
            users: formattedUsers,
            total: totalCount ?? formattedUsers.length,
        };

        if (pagination.enabled) {
            response.page = pagination.page;
            response.limit = pagination.limit;
        }

        return res.status(200).json(response);
    } catch (err) {
        console.error("Get All Users Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to load users",
        });
    }
};

const getAdminUserDetails = async (req, res) => {
    try {
        const { userId } = req.params;

        if (!isValidObjectId(userId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
        }

        const user = await User.findById(userId).select(
            "_id firstName lastName emailId age role status isGuest problemSolved favoriteProblems createdAt"
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        const statsMap = await getSubmissionStatsMap([user._id]);
        return res.status(200).json({
            success: true,
            user: formatAdminUser(user, statsMap.get(user._id.toString())),
        });
    } catch (err) {
        console.error("Get Admin User Details Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to load user details",
        });
    }
};

const updateUserRole = async (req, res) => {
    try {
        const { userId } = req.params;
        const { role } = req.body || {};

        if (!isValidObjectId(userId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
        }

        if (!["user", "admin"].includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Invalid role. Expected 'user' or 'admin'",
            });
        }

        if (req.result?._id?.toString() === userId && role !== "admin") {
            return res.status(400).json({
                success: false,
                message: "You cannot change your own admin role",
            });
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { role },
            { new: true, runValidators: true }
        ).select("_id firstName lastName emailId age role status problemSolved favoriteProblems createdAt");

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "User role updated successfully",
            user: formatAdminUser(updatedUser),
        });
    } catch (err) {
        console.error("Update User Role Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to update user role",
        });
    }
};

const updateUserStatus = async (req, res) => {
    try {
        const { userId } = req.params;
        const { status } = req.body || {};

        if (!isValidObjectId(userId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
        }

        if (!["active", "suspended"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid status. Expected 'active' or 'suspended'",
            });
        }

        if (req.result?._id?.toString() === userId && status === "suspended") {
            return res.status(400).json({
                success: false,
                message: "You cannot suspend your own account",
            });
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { status },
            { new: true, runValidators: true }
        ).select("_id firstName lastName emailId age role status problemSolved favoriteProblems createdAt");

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "User status updated successfully",
            user: formatAdminUser(updatedUser),
        });
    } catch (err) {
        console.error("Update User Status Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to update user status",
        });
    }
};

const deleteAdminUser = async (req, res) => {
    try {
        const { userId } = req.params;

        if (!isValidObjectId(userId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
        }

        if (req.result?._id?.toString() === userId) {
            return res.status(400).json({
                success: false,
                message: "You cannot delete your own account",
            });
        }

        const deletedUser = await User.findByIdAndDelete(userId);
        if (!deletedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        const userDiscussions = await Discussion.find({ userId }).select("_id");
        const discussionIds = userDiscussions.map((d) => d._id);

        await Promise.all([
            Submission.deleteMany({ userId }),
            Comment.deleteMany(
                discussionIds.length > 0
                    ? { $or: [{ userId }, { discussionId: { $in: discussionIds } }] }
                    : { userId }
            ),
            Discussion.deleteMany({ userId }),
        ]);

        return res.status(200).json({
            success: true,
            message: "User deleted successfully",
        });
    } catch (err) {
        console.error("Delete Admin User Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to delete user",
        });
    }
};

module.exports = {
    getAllUsers,
    getAdminUserDetails,
    updateUserRole,
    updateUserStatus,
    deleteAdminUser,
};
