const axios = require("axios");

const LANGUAGE_ALIASES = {
    "c++": "c++",
    "cpp": "c++",
    "java": "java",
    "javascript": "javascript",
    "js": "javascript",
};

const LANGUAGE_IDS = {
    "c++": 54,
    "java": 62,
    "javascript": 63,
};

const getJudge0BaseUrl = () => process.env.JUDGE0_URL || "http://127.0.0.1:2358";

/**
 * Normalize a language name to the canonical schema enum value.
 */
const normalizeLanguage = (lang) => {
    if (typeof lang !== "string") return undefined;
    return LANGUAGE_ALIASES[lang.trim().toLowerCase()];
};

/**
 * Resolve a language name to its Judge0 language ID.
 */
const getLanguageById = (lang) => {
    const normalized = normalizeLanguage(lang);
    return normalized ? LANGUAGE_IDS[normalized] : undefined;
};

const submitBatch = async (submissions) => {
    if (!Array.isArray(submissions) || submissions.length === 0) {
        throw new Error("No submissions provided to Judge0");
    }

    const url = `${getJudge0BaseUrl()}/submissions/batch?base64_encoded=false&wait=false`;
    const response = await axios.post(
        url,
        { submissions },
        {
            headers: { "Content-Type": "application/json" },
            proxy: false,
            timeout: 10000,
        }
    );

    return response.data;
};

const submitToken = async (tokens) => {
    if (!Array.isArray(tokens) || tokens.length === 0) {
        throw new Error("No Judge0 tokens provided");
    }

    const response = await axios.get(`${getJudge0BaseUrl()}/submissions/batch`, {
        params: {
            tokens: tokens.join(","),
            base64_encoded: false,
        },
        proxy: false,
        timeout: 10000,
    });

    return response.data.submissions;
};

/**
 * Submit a batch to Judge0 and poll until all submissions finish or timeout.
 */
const runJudge0Batch = async (submissions, { maxAttempts = 30, pollIntervalMs = 1000 } = {}) => {
    const submitResult = await submitBatch(submissions);
    const tokens = submitResult.map((value) => value.token);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const results = await submitToken(tokens);
        const allFinished =
            Array.isArray(results) &&
            results.every((result) => result?.status?.id !== 1 && result?.status?.id !== 2);

        if (allFinished) {
            return { timedOut: false, results };
        }

        await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
    }

    return { timedOut: true, results: [] };
};

/**
 * Map a single Judge0 status ID to our internal status string.
 */
const mapJudge0Status = (statusId) => {
    if (statusId === 3) return "accepted";
    if (statusId === 4) return "wrong";
    if (statusId === 5) return "tle";
    if (statusId === 6) return "compile_error";
    if (statusId >= 7 && statusId <= 12) return "runtime_error";
    return "error";
};

/**
 * Determine overall verdict across all Judge0 test-case results.
 */
const determineSubmissionStatus = (testResults) => {
    if (!Array.isArray(testResults) || testResults.length === 0) {
        return "error";
    }
    if (testResults.every((result) => result?.status?.id === 3)) {
        return "accepted";
    }
    if (testResults.some((result) => result?.status?.id === 6)) {
        return "compile_error";
    }
    if (testResults.some((result) => result?.status?.id === 5)) {
        return "tle";
    }
    if (testResults.some((result) => result?.status?.id >= 7 && result?.status?.id <= 12)) {
        return "runtime_error";
    }
    if (testResults.some((result) => (result?.status?.id || 0) >= 13)) {
        return "error";
    }
    return "wrong";
};

/**
 * Extract the first relevant compiler/runtime/internal error message from Judge0 results.
 * Judge0 is queried with base64_encoded=false, so fields are already plain UTF-8 strings.
 */
const extractJudge0Error = (testResults) => {
    if (!Array.isArray(testResults)) return "";
    for (const result of testResults) {
        const msg = result?.compile_output || result?.stderr || result?.message;
        if (msg) return msg;
    }
    return "";
};

module.exports = {
    normalizeLanguage,
    getLanguageById,
    submitBatch,
    submitToken,
    runJudge0Batch,
    mapJudge0Status,
    determineSubmissionStatus,
    extractJudge0Error,
};
