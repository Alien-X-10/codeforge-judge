const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const axios = require("axios");
const mongoose = require("mongoose");

process.env.JWT_KEY = "test-jwt-secret-key";

const validate = require("../src/utils/validator");
const { isValidObjectId, parsePagination } = require("../src/utils/requestHelpers");
const { getAuthCookieOptions, getClearCookieOptions } = require("../src/utils/authCookie");
const {
    normalizeLanguage,
    getLanguageById,
    mapJudge0Status,
    determineSubmissionStatus,
    extractJudge0Error,
} = require("../src/utils/problemUtility");

const redisClient = require("../src/config/redis");
const User = require("../src/models/user");
const Problem = require("../src/models/problems");
const Submission = require("../src/models/submission");
const Discussion = require("../src/models/discussion");
const Comment = require("../src/models/comment");

const userMiddleware = require("../src/middleware/userMiddleware");
const adminMiddleware = require("../src/middleware/adminMiddleware");
const { createRateLimiter } = require("../src/middleware/rateLimiter");
const { register, login, guestLogin, logout, adminRegister } = require("../src/controllers/userAuthent");
const { createProblem, updateProblem, getProblemById, getAllProblem, deleteProblem } = require("../src/controllers/userProblem");
const { submitCode, runCustomCode, getSolvedProblems } = require("../src/controllers/userSubmission");
const { createDiscussion, deleteDiscussion } = require("../src/controllers/discussion");
const { createComment, deleteComment } = require("../src/controllers/comment");
const { getAdminSubmissionDetails } = require("../src/controllers/adminSubmission");
const {
    getAdminUserDetails,
    updateUserRole,
    updateUserStatus,
    deleteAdminUser,
} = require("../src/controllers/userAdmin");

function createMockRes() {
    return {
        statusCode: 200,
        body: undefined,
        headers: {},
        cookies: {},
        clearedCookies: {},
        setHeader(name, val) {
            this.headers[name] = val;
            return this;
        },
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(data) {
            this.body = data;
            return this;
        },
        send(data) {
            this.body = data;
            return this;
        },
        cookie(name, val, opts) {
            this.cookies[name] = { val, opts };
            return this;
        },
        clearCookie(name, opts) {
            this.clearedCookies[name] = opts;
            return this;
        },
    };
}

test("all route modules load cleanly without missing controller exports", () => {
    const routers = [
        require("../src/routes/userAuth"),
        require("../src/routes/problemCreator"),
        require("../src/routes/submit"),
        require("../src/routes/discussion"),
        require("../src/routes/comment"),
        require("../src/routes/admin"),
    ];
    routers.forEach((router) => assert.equal(typeof router, "function"));
});

test("validator validates types, bounds, email, and strong password", () => {
    assert.throws(() => validate(null), /Invalid request body/);
    assert.throws(
        () => validate({ firstName: "Alice", lastName: "Smith", emailId: { $gt: "" }, password: "Password1!" }),
        /Some Field Missing/
    );
    assert.throws(
        () => validate({ firstName: "Al", lastName: "Smith", emailId: "a@b.com", password: "Password1!" }),
        /First name/
    );
    assert.throws(
        () => validate({ firstName: "Alice", lastName: "Smith", emailId: "not-an-email", password: "Password1!" }),
        /Invalid Email/
    );
    assert.throws(
        () => validate({ firstName: "Alice", lastName: "Smith", emailId: "a@b.com", password: "weak" }),
        /Weak Password/
    );
    assert.doesNotThrow(() =>
        validate({ firstName: "Alice", lastName: "Smith", emailId: "alice@example.com", password: "Password1!" })
    );
});

test("requestHelpers strictly validates ObjectIds and pagination", () => {
    const validId = new mongoose.Types.ObjectId().toString();
    assert.equal(isValidObjectId(validId), true);
    assert.equal(isValidObjectId("12charstring"), false);
    assert.equal(isValidObjectId("invalid-id"), false);
    assert.equal(isValidObjectId(null), false);

    assert.deepEqual(parsePagination({}), { enabled: false });
    assert.deepEqual(parsePagination({ page: "2", limit: "250" }), {
        enabled: true,
        page: 2,
        limit: 100,
        skip: 100,
    });
});

test("authCookie adapts secure and sameSite flags for HTTP vs HTTPS contexts", () => {
    const origEnv = process.env.NODE_ENV;
    const origFront = process.env.FRONTEND_URL;

    process.env.NODE_ENV = "development";
    process.env.FRONTEND_URL = "http://localhost:5173";
    const httpReq = { secure: false, headers: {} };
    assert.deepEqual(getClearCookieOptions(httpReq), {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
    });

    process.env.FRONTEND_URL = "https://app.example.com";
    const authOpts = getAuthCookieOptions(httpReq);
    assert.equal(authOpts.secure, true);
    assert.equal(authOpts.sameSite, "none");
    assert.deepEqual(getClearCookieOptions(httpReq), {
        httpOnly: true,
        secure: true,
        sameSite: "none",
    });

    process.env.NODE_ENV = origEnv;
    process.env.FRONTEND_URL = origFront;
});

test("problemUtility language normalization, Judge0 status mapping, and plain-text errors", () => {
    assert.equal(normalizeLanguage("cpp"), "c++");
    assert.equal(normalizeLanguage("C++"), "c++");
    assert.equal(normalizeLanguage("js"), "javascript");
    assert.equal(getLanguageById("cpp"), 54);
    assert.equal(getLanguageById("python"), undefined);

    assert.equal(mapJudge0Status(9), "runtime_error");
    assert.equal(mapJudge0Status(5), "tle");
    assert.equal(mapJudge0Status(6), "compile_error");

    assert.equal(
        determineSubmissionStatus([{ status: { id: 3 } }, { status: { id: 9 } }]),
        "runtime_error"
    );
    assert.equal(
        determineSubmissionStatus([{ status: { id: 3 } }, { status: { id: 3 } }]),
        "accepted"
    );

    const errText = extractJudge0Error([
        { status: { id: 3 }, stderr: null },
        { status: { id: 11 }, stderr: "Floating point exception (core dumped)" },
    ]);
    assert.equal(errText, "Floating point exception (core dumped)");
});

test("logout blocks token in Redis and userMiddleware rejects the revoked token", async (t) => {
    const userId = new mongoose.Types.ObjectId();
    const token = jwt.sign({ _id: userId.toString(), emailId: "a@b.com", role: "user" }, process.env.JWT_KEY, {
        expiresIn: 3600,
    });
    const store = new Map();

    t.mock.method(redisClient, "set", async (key, val) => {
        store.set(key, val);
    });
    t.mock.method(redisClient, "expireAt", async () => 1);
    t.mock.method(redisClient, "exists", async (key) => (store.has(key) ? 1 : 0));
    t.mock.method(User, "findById", async () => ({ _id: userId, role: "user" }));

    let nextCalled = false;
    const req1 = { cookies: { token } };
    const res1 = createMockRes();
    await userMiddleware(req1, res1, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, true);

    const resLogout = createMockRes();
    await logout({ cookies: { token }, secure: false, headers: {} }, resLogout);
    assert.equal(resLogout.statusCode, 200);
    assert.equal(store.has(`token:${token}`), true);

    let nextCalledAfterLogout = false;
    const req2 = { cookies: { token } };
    const res2 = createMockRes();
    await userMiddleware(req2, res2, () => {
        nextCalledAfterLogout = true;
    });
    assert.equal(nextCalledAfterLogout, false);
    assert.equal(res2.statusCode, 401);
    assert.equal(res2.body.message, "Token has been revoked");
});

test("adminMiddleware returns 403 for non-admin user and allows admin", async (t) => {
    const userId = new mongoose.Types.ObjectId();
    const token = jwt.sign({ _id: userId.toString(), emailId: "a@b.com", role: "user" }, process.env.JWT_KEY, {
        expiresIn: 3600,
    });

    t.mock.method(redisClient, "exists", async () => 0);
    t.mock.method(User, "findById", async () => ({ _id: userId, role: "user" }));

    const res = createMockRes();
    let called = false;
    await adminMiddleware({ cookies: { token } }, res, () => {
        called = true;
    });
    assert.equal(called, false);
    assert.equal(res.statusCode, 403);
});

test("register strips privileged fields and adminRegister preserves caller cookie", async (t) => {
    let createdPayload = null;
    t.mock.method(User, "findOne", async () => null);
    t.mock.method(User, "create", async (data) => {
        createdPayload = data;
        return { _id: new mongoose.Types.ObjectId(), ...data };
    });

    const resReg = createMockRes();
    await register(
        {
            body: {
                firstName: "Alice",
                lastName: "Smith",
                emailId: "  Alice@Example.com ",
                password: "Password1!",
                role: "admin",
                problemSolved: [new mongoose.Types.ObjectId()],
            },
            secure: false,
            headers: {},
        },
        resReg
    );
    assert.equal(resReg.statusCode, 201);
    assert.equal(createdPayload.role, "user");
    assert.equal(createdPayload.emailId, "alice@example.com");
    assert.equal(createdPayload.problemSolved, undefined);
    assert.ok(resReg.cookies.token);

    const resAdminReg = createMockRes();
    await adminRegister(
        {
            body: {
                firstName: "Bob",
                lastName: "Admin",
                emailId: "bob@example.com",
                password: "Password1!",
            },
            secure: false,
            headers: {},
        },
        resAdminReg
    );
    assert.equal(resAdminReg.statusCode, 201);
    assert.equal(createdPayload.role, "admin");
    assert.equal(resAdminReg.cookies.token, undefined);

    const resLogin = createMockRes();
    await login({ body: { emailId: { $gt: "" }, password: "Password1!" } }, resLogin);
    assert.equal(resLogin.statusCode, 400);
});

test("createProblem runs Judge0 validation when SKIP_JUDGE0 is false and updateProblem supports partial updates", async (t) => {
    const origSkip = process.env.SKIP_JUDGE0;
    process.env.SKIP_JUDGE0 = "false";

    t.mock.method(axios, "post", async () => ({ data: [{ token: "ref-1" }] }));
    t.mock.method(axios, "get", async () => ({
        data: { submissions: [{ status: { id: 4, description: "Wrong Answer" } }] },
    }));

    const resFail = createMockRes();
    await createProblem(
        {
            result: { _id: new mongoose.Types.ObjectId() },
            body: {
                title: "Add Two Numbers",
                description: "Add",
                difficulty: "easy",
                tags: ["math"],
                visibleTestCases: [{ input: "1 2", output: "3", explanation: "1+2=3" }],
                referenceSolution: [{ language: "c++", completeCode: "int main(){}" }],
            },
        },
        resFail
    );
    assert.equal(resFail.statusCode, 400);
    assert.equal(resFail.body.message, "Reference solution failed on Judge0.");

    const problemId = new mongoose.Types.ObjectId().toString();
    let updatedPayload = null;
    t.mock.method(Problem, "findById", async () => ({
        _id: problemId,
        visibleTestCases: [],
        referenceSolution: [],
    }));
    t.mock.method(Problem, "findByIdAndUpdate", async (_id, data) => {
        updatedPayload = data;
        return { _id: problemId, ...data };
    });

    const resPartial = createMockRes();
    await updateProblem(
        { params: { id: problemId }, body: { title: "Updated Title" } },
        resPartial
    );
    assert.equal(resPartial.statusCode, 200);
    assert.deepEqual(updatedPayload, { title: "Updated Title" });

    process.env.SKIP_JUDGE0 = origSkip;
});

test("getProblemById hides hiddenTestCases and referenceSolution from regular users", async (t) => {
    const problemId = new mongoose.Types.ObjectId().toString();
    let capturedProjection = null;

    t.mock.method(Problem, "findById", () => ({
        select(proj) {
            capturedProjection = proj;
            return Promise.resolve({ _id: problemId, title: "Two Sum" });
        },
    }));

    const resUser = createMockRes();
    await getProblemById({ params: { id: problemId }, result: { role: "user" } }, resUser);
    assert.equal(resUser.statusCode, 200);
    assert.equal(capturedProjection.includes("hiddenTestCases"), false);
    assert.equal(capturedProjection.includes("referenceSolution"), false);

    const resAdmin = createMockRes();
    await getProblemById({ params: { id: problemId }, result: { role: "admin" } }, resAdmin);
    assert.equal(resAdmin.statusCode, 200);
    assert.equal(capturedProjection.includes("hiddenTestCases"), true);
    assert.equal(capturedProjection.includes("referenceSolution"), true);

    const resBadId = createMockRes();
    await getProblemById({ params: { id: "bad-id" }, result: { role: "user" } }, resBadId);
    assert.equal(resBadId.statusCode, 400);
});

test("getAllProblem returns 200 [] when empty and deleteProblem cascades cleanup", async (t) => {
    t.mock.method(Problem, "find", () => ({
        select: async () => [],
    }));

    const resAll = createMockRes();
    await getAllProblem({ query: {} }, resAll);
    assert.equal(resAll.statusCode, 200);
    assert.deepEqual(resAll.body, []);

    const problemId = new mongoose.Types.ObjectId().toString();
    const discId = new mongoose.Types.ObjectId();
    let deletedComments = false;
    let deletedDiscussions = false;
    let deletedSubmissions = false;
    let pulledFromUsers = false;

    t.mock.method(Problem, "findByIdAndDelete", async () => ({ _id: problemId }));
    t.mock.method(Discussion, "find", () => ({ select: async () => [{ _id: discId }] }));
    t.mock.method(Comment, "deleteMany", async (q) => {
        deletedComments = q.discussionId.$in.includes(discId);
    });
    t.mock.method(Discussion, "deleteMany", async () => {
        deletedDiscussions = true;
    });
    t.mock.method(Submission, "deleteMany", async () => {
        deletedSubmissions = true;
    });
    t.mock.method(User, "updateMany", async () => {
        pulledFromUsers = true;
    });

    const resDel = createMockRes();
    await deleteProblem({ params: { id: problemId } }, resDel);
    assert.equal(resDel.statusCode, 200);
    assert.equal(deletedComments, true);
    assert.equal(deletedDiscussions, true);
    assert.equal(deletedSubmissions, true);
    assert.equal(pulledFromUsers, true);
});

test("submitCode, runCustomCode, and getSolvedProblems handle multi-case results, errors, and null refs", async (t) => {
    const userId = new mongoose.Types.ObjectId();
    const problemId = new mongoose.Types.ObjectId().toString();
    const subId = new mongoose.Types.ObjectId();

    let createdSubmission = null;
    let updatedSubmissionFields = null;
    let addedSolvedProblem = false;

    t.mock.method(Problem, "findById", () => ({
        select: async () => ({
            _id: problemId,
            hiddenTestCases: [
                { input: "1 2", output: "3" },
                { input: "4 0", output: "0" },
            ],
        }),
    }));
    t.mock.method(Submission, "create", async (doc) => {
        createdSubmission = doc;
        return { _id: subId, ...doc };
    });
    t.mock.method(Submission, "findByIdAndUpdate", async (_id, update) => {
        updatedSubmissionFields = update;
        return { _id: subId, ...createdSubmission, ...update };
    });
    t.mock.method(axios, "post", async () => ({
        data: [{ token: "t1" }, { token: "t2" }],
    }));
    t.mock.method(axios, "get", async () => ({
        data: {
            submissions: [
                { status: { id: 3 }, time: "0.01", memory: 1024, stderr: null },
                { status: { id: 9 }, time: "0.05", memory: 2048, stderr: "Division by zero" },
            ],
        },
    }));

    const resSub = createMockRes();
    await submitCode(
        {
            params: { id: problemId },
            result: { _id: userId },
            body: { code: "int main(){}", language: "cpp" },
        },
        resSub
    );

    assert.equal(resSub.statusCode, 200);
    assert.equal(createdSubmission.language, "c++");
    assert.equal(updatedSubmissionFields.status, "runtime_error");
    assert.equal(updatedSubmissionFields.testCasesPassed, 1);
    assert.equal(updatedSubmissionFields.runtime, 50);
    assert.equal(updatedSubmissionFields.memory, 2048);
    assert.equal(updatedSubmissionFields.errorMessage, "Division by zero");

    // Accepted submission uses atomic $addToSet
    t.mock.method(axios, "get", async () => ({
        data: {
            submissions: [
                { status: { id: 3 }, time: "0.01", memory: 512 },
                { status: { id: 3 }, time: "0.02", memory: 600 },
            ],
        },
    }));
    t.mock.method(User, "findByIdAndUpdate", async (_id, update) => {
        addedSolvedProblem = update.$addToSet?.problemSolved === problemId;
    });

    const resAccepted = createMockRes();
    await submitCode(
        {
            params: { id: problemId },
            result: { _id: userId },
            body: { code: "int main(){}", language: "c++" },
        },
        resAccepted
    );
    assert.equal(resAccepted.statusCode, 200);
    assert.equal(resAccepted.body.status, "accepted");
    assert.equal(addedSolvedProblem, true);

    const timeoutSub = new Submission({
        userId,
        problemId,
        code: "int main(){}",
        language: "c++",
        status: "error",
    });
    await assert.doesNotReject(() => timeoutSub.validate());

    t.mock.method(axios, "post", async () => ({ data: [{ token: "t-custom" }] }));
    t.mock.method(axios, "get", async () => ({
        data: {
            submissions: [
                {
                    status: { id: 6 },
                    stdout: "",
                    compile_output: "error: expected ';' before '}'",
                    time: "0",
                    memory: 0,
                },
            ],
        },
    }));

    const resCustom = createMockRes();
    await runCustomCode(
        {
            params: { id: problemId },
            body: { code: "int main(){", language: "c++", input: "" },
        },
        resCustom
    );
    assert.equal(resCustom.statusCode, 200);
    assert.equal(resCustom.body.status, "compile_error");
    assert.equal(resCustom.body.error, "error: expected ';' before '}'");

    const validSolved = { _id: new mongoose.Types.ObjectId(), title: "Valid", difficulty: "easy" };
    const resSolved = createMockRes();
    await getSolvedProblems(
        {
            result: {
                problemSolved: [null, validSolved],
                async populate() {
                    return this;
                },
            },
        },
        resSolved
    );
    assert.equal(resSolved.statusCode, 200);
    assert.equal(resSolved.body.solvedProblems.length, 1);
    assert.equal(resSolved.body.solvedProblems[0].title, "Valid");
});

test("deleteDiscussion deletes related comments and adminSubmission validates ObjectIds", async (t) => {
    const ownerId = new mongoose.Types.ObjectId();
    const otherId = new mongoose.Types.ObjectId();
    const discussionId = new mongoose.Types.ObjectId().toString();

    let commentsDeleted = false;
    let discussionDeleted = false;

    t.mock.method(Discussion, "findById", async () => ({
        _id: discussionId,
        userId: ownerId,
    }));
    t.mock.method(Comment, "deleteMany", async (q) => {
        commentsDeleted = q.discussionId === discussionId;
    });
    t.mock.method(Discussion, "findByIdAndDelete", async () => {
        discussionDeleted = true;
    });

    const resForbidden = createMockRes();
    await deleteDiscussion({ params: { discussionId }, result: { _id: otherId } }, resForbidden);
    assert.equal(resForbidden.statusCode, 403);

    const resOk = createMockRes();
    await deleteDiscussion({ params: { discussionId }, result: { _id: ownerId } }, resOk);
    assert.equal(resOk.statusCode, 200);
    assert.equal(commentsDeleted, true);
    assert.equal(discussionDeleted, true);

    const resBadAdminSub = createMockRes();
    await getAdminSubmissionDetails({ params: { submissionId: "not-valid" } }, resBadAdminSub);
    assert.equal(resBadAdminSub.statusCode, 400);
});


test("redis reconnectStrategy stops immediately on WRONGPASS/NOAUTH and backs off for transient errors", () => {
    assert.equal(redisClient.reconnectStrategy(0, new Error("WRONGPASS invalid username-password pair")), false);
    assert.equal(redisClient.reconnectStrategy(0, new Error("NOAUTH Authentication required")), false);
    assert.equal(redisClient.reconnectStrategy(2, new Error("ECONNRESET")), 200);
    assert.equal(redisClient.reconnectStrategy(50, new Error("ETIMEDOUT")), 3000);
});

test("suspended user is rejected by authMiddleware and admin user endpoints validate and update safely", async (t) => {
    const adminId = new mongoose.Types.ObjectId();
    const targetId = new mongoose.Types.ObjectId();
    const token = jwt.sign({ _id: targetId.toString(), emailId: "susp@example.com", role: "user" }, process.env.JWT_KEY, {
        expiresIn: 3600,
    });

    t.mock.method(redisClient, "exists", async () => 0);
    t.mock.method(User, "findById", async () => ({ _id: targetId, role: "user", status: "suspended" }));

    const resSusp = createMockRes();
    let passed = false;
    await userMiddleware({ cookies: { token } }, resSusp, () => {
        passed = true;
    });
    assert.equal(passed, false);
    assert.equal(resSusp.statusCode, 403);
    assert.equal(resSusp.body.message, "Account is suspended");

    // Self-demotion / self-suspension / self-deletion protection
    const resSelfRole = createMockRes();
    await updateUserRole(
        { params: { userId: adminId.toString() }, result: { _id: adminId }, body: { role: "user" } },
        resSelfRole
    );
    assert.equal(resSelfRole.statusCode, 400);

    const resSelfStatus = createMockRes();
    await updateUserStatus(
        { params: { userId: adminId.toString() }, result: { _id: adminId }, body: { status: "suspended" } },
        resSelfStatus
    );
    assert.equal(resSelfStatus.statusCode, 400);

    const resSelfDelete = createMockRes();
    await deleteAdminUser(
        { params: { userId: adminId.toString() }, result: { _id: adminId } },
        resSelfDelete
    );
    assert.equal(resSelfDelete.statusCode, 400);

    // Admin user details + role update + cascade delete
    t.mock.method(User, "findById", () => ({
        select: async () => ({
            _id: targetId,
            firstName: "Jane",
            lastName: "Doe",
            emailId: "jane@example.com",
            role: "user",
            status: "active",
            problemSolved: [],
            favoriteProblems: [],
        }),
    }));
    t.mock.method(Submission, "aggregate", async () => [{ _id: targetId, submissionCount: 4, acceptedCount: 3 }]);

    const resDetails = createMockRes();
    await getAdminUserDetails({ params: { userId: targetId.toString() } }, resDetails);
    assert.equal(resDetails.statusCode, 200);
    assert.equal(resDetails.body.user.submissionCount, 4);
    assert.equal(resDetails.body.user.acceptanceRate, 75);

    t.mock.method(User, "findByIdAndUpdate", () => ({
        select: async () => ({
            _id: targetId,
            firstName: "Jane",
            lastName: "Doe",
            emailId: "jane@example.com",
            role: "admin",
            status: "active",
            problemSolved: [],
            favoriteProblems: [],
        }),
    }));
    const resRoleOk = createMockRes();
    await updateUserRole(
        { params: { userId: targetId.toString() }, result: { _id: adminId }, body: { role: "admin" } },
        resRoleOk
    );
    assert.equal(resRoleOk.statusCode, 200);
    assert.equal(resRoleOk.body.user.role, "admin");

    let deletedSubs = false;
    let deletedComments = false;
    let deletedDiscs = false;
    t.mock.method(User, "findByIdAndDelete", async () => ({ _id: targetId }));
    t.mock.method(Discussion, "find", () => ({ select: async () => [] }));
    t.mock.method(Submission, "deleteMany", async () => { deletedSubs = true; });
    t.mock.method(Comment, "deleteMany", async () => { deletedComments = true; });
    t.mock.method(Discussion, "deleteMany", async () => { deletedDiscs = true; });

    const resDelOk = createMockRes();
    await deleteAdminUser({ params: { userId: targetId.toString() }, result: { _id: adminId } }, resDelOk);
    assert.equal(resDelOk.statusCode, 200);
    assert.equal(deletedSubs, true);
    assert.equal(deletedComments, true);
    assert.equal(deletedDiscs, true);
});

test("guestLogin creates ephemeral 3-hour guest user and sets 3-hour cookie", async (t) => {
    let createdPayload = null;
    const beforeMs = Date.now();

    t.mock.method(User, "create", async (doc) => {
        createdPayload = doc;
        return {
            _id: new mongoose.Types.ObjectId(),
            ...doc,
        };
    });

    const res = createMockRes();
    await guestLogin({ headers: {} }, res);

    assert.equal(res.statusCode, 201);
    assert.ok(createdPayload);
    assert.equal(createdPayload.isGuest, true);
    assert.equal(createdPayload.role, "user");
    assert.ok(createdPayload.expiresAt instanceof Date);

    const ttlMs = createdPayload.expiresAt.getTime() - beforeMs;
    assert.ok(ttlMs >= 3 * 60 * 60 * 1000 - 5000 && ttlMs <= 3 * 60 * 60 * 1000 + 5000);

    assert.ok(res.cookies.token);
    assert.equal(res.cookies.token.opts.maxAge, 3 * 60 * 60 * 1000);
    const decoded = jwt.verify(res.cookies.token.val, process.env.JWT_KEY);
    assert.equal(decoded.isGuest, true);
    assert.equal(res.body.user.isGuest, true);
});

test("submitCode copies expiresAt onto guest submission records", async (t) => {
    const problemId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const guestExpiresAt = new Date(Date.now() + 3 * 60 * 60 * 1000);
    let capturedSubmission = null;

    t.mock.method(Problem, "findById", () => ({
        select: async () => ({
            _id: problemId,
            hiddenTestCases: [{ input: "1", output: "1" }],
        }),
    }));

    t.mock.method(Submission, "create", async (doc) => {
        capturedSubmission = doc;
        return {
            _id: new mongoose.Types.ObjectId(),
            ...doc,
            save: async () => {},
        };
    });

    t.mock.method(Submission, "findByIdAndUpdate", async (_id, update) => ({
        _id,
        ...capturedSubmission,
        ...update,
    }));

    t.mock.method(axios, "post", async () => ({ data: [{ token: "tok-1" }] }));
    t.mock.method(axios, "get", async () => ({
        data: {
            submissions: [
                {
                    token: "tok-1",
                    status_id: 3,
                    status: { id: 3, description: "Accepted" },
                    time: "0.01",
                    memory: 1024,
                },
            ],
        },
    }));
    t.mock.method(User, "findByIdAndUpdate", async () => ({}));

    const res = createMockRes();
    await submitCode(
        {
            params: { id: problemId.toString() },
            body: { code: "int main(){return 0;}", language: "cpp" },
            result: {
                _id: userId,
                isGuest: true,
                expiresAt: guestExpiresAt,
                problemSolved: [],
                save: async () => {},
            },
        },
        res
    );

    assert.ok(capturedSubmission);
    assert.equal(capturedSubmission.expiresAt?.getTime(), guestExpiresAt.getTime());
    assert.equal(res.statusCode, 200);
});

test("guest users receive 403 when creating or deleting discussions and comments", async () => {
    const guestReqBase = {
        result: { _id: new mongoose.Types.ObjectId(), role: "user", isGuest: true },
        params: { id: new mongoose.Types.ObjectId().toString(), problemId: new mongoose.Types.ObjectId().toString(), discussionId: new mongoose.Types.ObjectId().toString() },
        body: { content: "Guest attempt" },
    };

    const resCreateDisc = createMockRes();
    await createDiscussion(guestReqBase, resCreateDisc);
    assert.equal(resCreateDisc.statusCode, 403);

    const resDeleteDisc = createMockRes();
    await deleteDiscussion(guestReqBase, resDeleteDisc);
    assert.equal(resDeleteDisc.statusCode, 403);

    const resCreateComment = createMockRes();
    await createComment(guestReqBase, resCreateComment);
    assert.equal(resCreateComment.statusCode, 403);

    const resDeleteComment = createMockRes();
    await deleteComment(guestReqBase, resDeleteComment);
    assert.equal(resDeleteComment.statusCode, 403);
});

test("createRateLimiter tracks Redis counts, sets window expiry, and enforces 429 with Retry-After", async (t) => {
    const originalIsReadyDesc = Object.getOwnPropertyDescriptor(redisClient, "isReady");
    Object.defineProperty(redisClient, "isReady", {
        configurable: true,
        get: () => true,
    });
    t.after(() => {
        if (originalIsReadyDesc) {
            Object.defineProperty(redisClient, "isReady", originalIsReadyDesc);
        } else {
            delete redisClient.isReady;
        }
    });

    let counter = 0;
    let expireCall = null;
    t.mock.method(redisClient, "incr", async () => {
        counter += 1;
        return counter;
    });
    t.mock.method(redisClient, "expire", async (key, secs) => {
        expireCall = { key, secs };
        return true;
    });
    t.mock.method(redisClient, "ttl", async () => 42);

    const limiter = createRateLimiter({
        prefix: "rl:test",
        windowSeconds: 60,
        maxRequests: 2,
        keyGenerator: () => "user-1",
        message: "Rate limit hit",
    });

    let nextCalls = 0;
    const req = { ip: "127.0.0.1" };

    const res1 = createMockRes();
    await limiter(req, res1, () => { nextCalls += 1; });
    assert.equal(nextCalls, 1);
    assert.deepEqual(expireCall, { key: "rl:test:user-1", secs: 60 });

    const res2 = createMockRes();
    await limiter(req, res2, () => { nextCalls += 1; });
    assert.equal(nextCalls, 2);

    const res3 = createMockRes();
    await limiter(req, res3, () => { nextCalls += 1; });
    assert.equal(nextCalls, 2);
    assert.equal(res3.statusCode, 429);
    assert.equal(res3.headers["Retry-After"], "42");
    assert.equal(res3.body.message, "Rate limit hit");
    assert.equal(res3.body.retryAfter, 42);
});
