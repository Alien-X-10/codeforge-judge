const User = require("../models/user");
const Problem = require("../models/problems");
const Submission = require("../models/submission");

const getAdminDashboard = async (req, res) => {
    try {
        const [
            totalUsers,
            totalAdmins,
            totalProblems,
            totalSubmissions,
            acceptedSubmissions,
            wrongSubmissions,
            pendingSubmissions,
            easyProblems,
            mediumProblems,
            hardProblems,
        ] = await Promise.all([
            User.countDocuments({ role: "user" }),
            User.countDocuments({ role: "admin" }),
            Problem.countDocuments(),
            Submission.countDocuments(),
            Submission.countDocuments({ status: "accepted" }),
            Submission.countDocuments({ status: "wrong" }),
            Submission.countDocuments({ status: "pending" }),
            Problem.countDocuments({ difficulty: "easy" }),
            Problem.countDocuments({ difficulty: "medium" }),
            Problem.countDocuments({ difficulty: "hard" }),
        ]);

        return res.status(200).json({
            success: true,
            users: {
                total: totalUsers,
                admins: totalAdmins,
            },
            problems: {
                total: totalProblems,
                easy: easyProblems,
                medium: mediumProblems,
                hard: hardProblems,
            },
            submissions: {
                total: totalSubmissions,
                accepted: acceptedSubmissions,
                wrong: wrongSubmissions,
                pending: pendingSubmissions,
            },
        });
    } catch (err) {
        console.error("ADMIN DASHBOARD ERROR:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to load admin dashboard",
        });
    }
};

module.exports = {
    getAdminDashboard,
};
