const mongoose = require("mongoose");

/**
 * Strictly validate a 24-character hex MongoDB ObjectId string.
 */
function isValidObjectId(id) {
    return (
        typeof id === "string" &&
        mongoose.Types.ObjectId.isValid(id) &&
        new mongoose.Types.ObjectId(id).toString() === id
    );
}

/**
 * Parse optional pagination query parameters (`page` and `limit`).
 * Only activates pagination when either query param is explicitly supplied,
 * preserving full-list responses for existing callers that omit them.
 */
function parsePagination(query = {}) {
    if (query.page === undefined && query.limit === undefined) {
        return { enabled: false };
    }

    const parsedPage = Number.parseInt(query.page, 10);
    const parsedLimit = Number.parseInt(query.limit, 10);

    const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const limit = Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(parsedLimit, 100)
        : 20;

    return {
        enabled: true,
        page,
        limit,
        skip: (page - 1) * limit,
    };
}

module.exports = {
    isValidObjectId,
    parsePagination,
};
