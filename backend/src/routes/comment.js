const express = require('express');

const commentRouter = express.Router();

const userMiddleware = require('../middleware/userMiddleware');

const {
    createComment,
    getDiscussionComments,
    deleteComment
} = require('../controllers/comment');


// =========================================================
// CREATE COMMENT
// =========================================================

commentRouter.post(
    '/',
    userMiddleware,
    createComment
);


// =========================================================
// GET COMMENTS FOR A DISCUSSION
// =========================================================

commentRouter.get(
    '/discussion/:discussionId',
    getDiscussionComments
);


// =========================================================
// DELETE COMMENT
// =========================================================

commentRouter.delete(
    '/:commentId',
    userMiddleware,
    deleteComment
);


module.exports = commentRouter;