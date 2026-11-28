const crypto = require("crypto");
const User = require("../models/user");
const Problem = require("../models/problems");
const Submission = require("../models/submission");
const validate = require("../utils/validator");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const redisClient = require("../config/redis");
const { getAuthCookieOptions, getClearCookieOptions } = require("../utils/authCookie");

const GUEST_SESSION_TTL_SECONDS = 3 * 60 * 60; // 3 hours

/**
 * Shared registration logic for user and admin signup.
 */
const registerAccount = async (req, res, role) => {
    validate(req.body);

    const { firstName, lastName, emailId, age, password } = req.body;
    const normalizedEmail = emailId.trim().toLowerCase();

    const existingUser = await User.findOne({ emailId: normalizedEmail });
    if (existingUser) {
        const err = new Error("Email already exists");
        err.statusCode = 409;
        throw err;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userPayload = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        emailId: normalizedEmail,
        password: hashedPassword,
        role,
    };

    if (age !== undefined) {
        userPayload.age = age;
    }

    const user = await User.create(userPayload);

    if (role === "user") {
        const token = jwt.sign(
            { _id: user._id, emailId: user.emailId, role: user.role },
            process.env.JWT_KEY,
            { expiresIn: 3600 }
        );
        res.cookie("token", token, getAuthCookieOptions(req));
    }

    return user;
};

const register = async (req, res) => {
    try {
        await registerAccount(req, res, "user");
        return res.status(201).send("User Registered Successfully");
    } catch (err) {
        const status = err.statusCode || 400;
        return res.status(status).json({
            success: false,
            message: err.message || "Registration failed",
        });
    }
};

const login = async (req, res) => {
    try {
        const { emailId, password } = req.body || {};

        if (
            typeof emailId !== "string" ||
            typeof password !== "string" ||
            !emailId.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required",
            });
        }

        const normalizedEmail = emailId.trim().toLowerCase();
        const user = await User.findOne({ emailId: normalizedEmail });

        if (!user || user.isGuest) {
            return res.status(401).json({
                success: false,
                message: "Invalid Credentials",
            });
        }

        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            return res.status(401).json({
                success: false,
                message: "Invalid Credentials",
            });
        }

        if (user.status === "suspended") {
            return res.status(403).json({
                success: false,
                message: "Account is suspended",
            });
        }

        const token = jwt.sign(
            { _id: user._id, emailId: user.emailId, role: user.role },
            process.env.JWT_KEY,
            { expiresIn: 3600 }
        );

        res.cookie("token", token, getAuthCookieOptions(req));
        return res.status(200).send("Logged In Successfully");
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "Login failed",
        });
    }
};

const logout = async (req, res) => {
    try {
        const { token } = req.cookies || {};
        const payload = token ? jwt.decode(token) : null;

        if (token && payload?.exp) {
            await redisClient.set(`token:${token}`, "Blocked");
            await redisClient.expireAt(`token:${token}`, payload.exp);
        }

        res.clearCookie("token", getClearCookieOptions(req));
        return res.status(200).send("Logged Out Successfully");
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "Logout failed",
        });
    }
};

const guestLogin = async (req, res) => {
    try {
        const randomSuffix = crypto.randomBytes(6).toString("hex");
        const randomPassword = crypto.randomBytes(16).toString("hex");
        const hashedPassword = await bcrypt.hash(randomPassword, 10);
        const expiresAt = new Date(Date.now() + GUEST_SESSION_TTL_SECONDS * 1000);

        const guestUser = await User.create({
            firstName: "Guest",
            lastName: "User",
            emailId: `guest_${randomSuffix}@guest.nexus.local`,
            password: hashedPassword,
            role: "user",
            isGuest: true,
            expiresAt,
        });

        const token = jwt.sign(
            {
                _id: guestUser._id,
                emailId: guestUser.emailId,
                role: guestUser.role,
                isGuest: true,
            },
            process.env.JWT_KEY,
            { expiresIn: GUEST_SESSION_TTL_SECONDS }
        );

        res.cookie(
            "token",
            token,
            getAuthCookieOptions(req, { maxAgeMs: GUEST_SESSION_TTL_SECONDS * 1000 })
        );

        return res.status(201).json({
            success: true,
            message: "Guest session started",
            expiresAt,
            user: {
                _id: guestUser._id,
                firstName: guestUser.firstName,
                lastName: guestUser.lastName,
                emailId: guestUser.emailId,
                role: guestUser.role,
                isGuest: true,
                expiresAt,
            },
        });
    } catch (err) {
        console.error("Guest Login Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to start guest session",
        });
    }
};

const adminRegister = async (req, res) => {
    try {
        await registerAccount(req, res, "admin");
        return res.status(201).send("Admin Registered Successfully");
    } catch (err) {
        const status = err.statusCode || 400;
        return res.status(status).json({
            success: false,
            message: err.message || "Admin registration failed",
        });
    }
};

const getProfile = async (req, res) => {
    try {
        const userId = req.result._id;

        const user = await User.findById(userId).select("-password -__v");
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        const totalProblems = await Problem.countDocuments();

        const submissions = await Submission.find({ userId })
            .sort({ createdAt: -1 })
            .select("-code -errorMessage -userId -updatedAt -__v")
            .populate("problemId", "title difficulty");

        const totalSubmissions = submissions.length;

        const acceptedSubmissions = submissions.filter(
            (submission) => submission.status?.toLowerCase() === "accepted"
        );
        const acceptedCount = acceptedSubmissions.length;

        const acceptanceRate =
            totalSubmissions > 0
                ? Math.round((acceptedCount / totalSubmissions) * 100)
                : 0;

        const solvedMap = new Map();
        acceptedSubmissions.forEach((submission) => {
            const problem = submission.problemId;
            if (!problem?._id) return;

            const problemId = problem._id.toString();
            if (!solvedMap.has(problemId)) {
                solvedMap.set(problemId, problem);
            }
        });

        const solvedProblems = Array.from(solvedMap.values());

        const easySolved = solvedProblems.filter((p) => p.difficulty === "easy").length;
        const mediumSolved = solvedProblems.filter((p) => p.difficulty === "medium").length;
        const hardSolved = solvedProblems.filter((p) => p.difficulty === "hard").length;

        const activityResult = await Submission.aggregate([
            { $match: { userId: user._id } },
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$createdAt",
                            timezone: "Asia/Kolkata",
                        },
                    },
                    count: { $sum: 1 },
                },
            },
            { $sort: { _id: 1 } },
        ]);

        const submissionActivity = {};
        activityResult.forEach((item) => {
            submissionActivity[item._id] = item.count;
        });

        return res.status(200).json({
            success: true,
            user: {
                _id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                emailId: user.emailId,
                role: user.role,
                isGuest: Boolean(user.isGuest),
                expiresAt: user.expiresAt || null,
                createdAt: user.createdAt,
            },
            stats: {
                solved: solvedProblems.length,
                submissions: totalSubmissions,
                accepted: acceptedCount,
                acceptanceRate,
                easy: easySolved,
                medium: mediumSolved,
                hard: hardSolved,
                totalProblems,
            },
            solvedProblems,
            recentSubmissions: submissions.slice(0, 10),
            submissionActivity,
        });
    } catch (err) {
        console.error("Get Profile Error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to load profile",
        });
    }
};

module.exports = {
    register,
    login,
    guestLogin,
    logout,
    adminRegister,
    getProfile,
};
