const redisClient = require("../config/redis");

/**
 * Create a Redis-backed fixed-window rate limiter middleware.
 */
function createRateLimiter({
    prefix = "rl",
    windowSeconds = 60,
    maxRequests = 20,
    keyGenerator = (req) => req.ip || "unknown",
    message = "Too many requests. Please try again shortly.",
} = {}) {
    return async (req, res, next) => {
        try {
            if (!redisClient?.isReady) {
                return next();
            }

            const identity = keyGenerator(req);
            const key = `${prefix}:${identity}`;
            const count = await redisClient.incr(key);

            if (count === 1) {
                await redisClient.expire(key, windowSeconds);
            }

            if (count > maxRequests) {
                const ttl = await redisClient.ttl(key);
                const retryAfter = ttl > 0 ? ttl : windowSeconds;
                res.setHeader("Retry-After", String(retryAfter));
                return res.status(429).json({
                    success: false,
                    message,
                    retryAfter,
                });
            }

            return next();
        } catch (err) {
            console.error("Rate Limiter Error:", err.message || err);
            return next();
        }
    };
}

const guestRateLimiter = createRateLimiter({
    prefix: "rl:guest",
    windowSeconds: 15 * 60,
    maxRequests: 10,
    keyGenerator: (req) => req.ip || req.headers?.["x-forwarded-for"] || "unknown",
    message: "Too many guest sessions created. Please try again later or register an account.",
});

const executionRateLimiter = createRateLimiter({
    prefix: "rl:exec",
    windowSeconds: 60,
    maxRequests: 20,
    keyGenerator: (req) => req.result?._id?.toString() || req.ip || "unknown",
    message: "Code execution rate limit exceeded. Please wait a minute before running again.",
});

module.exports = {
    createRateLimiter,
    guestRateLimiter,
    executionRateLimiter,
};
