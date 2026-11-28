const express = require('express');

const discussionRouter = express.Router();

const userMiddleware = require('../middleware/userMiddleware');

const {
    createDiscussion,
    getProblemDiscussions,
    deleteDiscussion
} = require('../controllers/discussion');


// =========================================================
// CREATE DISCUSSION
// =========================================================

discussionRouter.post(
    '/',
    userMiddleware,
    createDiscussion
);


// =========================================================
// GET DISCUSSIONS FOR A PROBLEM
// =========================================================

discussionRouter.get(
    '/problem/:problemId',
    getProblemDiscussions
);


// =========================================================
// DELETE DISCUSSION
// =========================================================

discussionRouter.delete(
    '/:discussionId',
    userMiddleware,
    deleteDiscussion
);


module.exports = discussionRouter;