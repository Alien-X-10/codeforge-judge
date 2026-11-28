const jwt = require("jsonwebtoken");
const User = require("../models/user");
const redisClient = require("../config/redis");

/**
 * Create an Express authentication middleware, optionally requiring admin role.
 */
function createAuthMiddleware({ requireAdmin = false } = {}) {
    return async (req, res, next) => {
        try {
            const { token } = req.cookies || {};

            if (!token) {
                return res.status(401).json({
                    success: false,
                    message: "Token is not present",
                });
            }

            const payload = jwt.verify(token, process.env.JWT_KEY);
            const { _id } = payload || {};

            if (!_id) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid token",
                });
            }

            const isBlocked = await redisClient.exists(`token:${token}`);
            if (isBlocked) {
                return res.status(401).json({
                    success: false,
                    message: "Token has been revoked",
                });
            }

            const user = await User.findById(_id);
            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: "User does not exist",
                });
            }

            if (user.status === "suspended") {
                return res.status(403).json({
                    success: false,
                    message: "Account is suspended",
                });
            }

            if (requireAdmin && user.role !== "admin") {
                return res.status(403).json({
                    success: false,
                    message: "Admin access required",
                });
            }

            req.result = user;
            next();
        } catch (err) {
            console.error(requireAdmin ? "ADMIN AUTH ERROR:" : "AUTH ERROR:", err.message);
            return res.status(401).json({
                success: false,
                message: err.message || "Authentication failed",
            });
        }
    };
}

module.exports = createAuthMiddleware;
