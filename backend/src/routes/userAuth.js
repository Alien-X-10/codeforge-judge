const express = require('express');

const authRouter = express.Router();

const {
    register,
    login,
    guestLogin,
    logout,
    adminRegister,
    getProfile
} = require('../controllers/userAuthent');

const userMiddleware =
    require("../middleware/userMiddleware");

const adminMiddleware =
    require("../middleware/adminMiddleware");

const { guestRateLimiter } =
    require("../middleware/rateLimiter");


authRouter.post(
    '/register',
    register
);

authRouter.post(
    '/login',
    login
);

authRouter.post(
    '/guest',
    guestRateLimiter,
    guestLogin
);

authRouter.post(
    '/logout',
    userMiddleware,
    logout
);

authRouter.post(
    '/admin/register',
    adminMiddleware,
    adminRegister
);


// ==========================================
// PROFILE
// ==========================================

authRouter.get(
    '/profile',
    userMiddleware,
    getProfile
);


module.exports = authRouter;
