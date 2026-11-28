/**
 * Determine whether the request/deployment requires cross-origin HTTPS cookies.
 */
function isHttpsCookieContext(req) {
    return (
        process.env.NODE_ENV === "production" ||
        (process.env.FRONTEND_URL || "").startsWith("https://") ||
        Boolean(req?.secure) ||
        req?.headers?.["x-forwarded-proto"] === "https"
    );
}

/**
 * Cookie options used when issuing an authentication token.
 */
function getAuthCookieOptions(req, { maxAgeMs = 60 * 60 * 1000 } = {}) {
    const isHttps = isHttpsCookieContext(req);
    return {
        maxAge: maxAgeMs,
        httpOnly: true,
        secure: isHttps,
        sameSite: isHttps ? "none" : "lax",
    };
}

/**
 * Cookie options used when clearing the authentication token on logout.
 */
function getClearCookieOptions(req) {
    const isHttps = isHttpsCookieContext(req);
    return {
        httpOnly: true,
        secure: isHttps,
        sameSite: isHttps ? "none" : "lax",
    };
}

module.exports = {
    getAuthCookieOptions,
    getClearCookieOptions,
};
