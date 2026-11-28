const mongoose = require('mongoose');

const { Schema } = mongoose;

const commentSchema = new Schema(
    {
        discussionId: {
            type: Schema.Types.ObjectId,
            ref: 'Discussion',
            required: true
        },

        userId: {
            type: Schema.Types.ObjectId,
            ref: 'user',
            required: true
        },

        content: {
            type: String,
            required: true,
            trim: true,
            minlength: 1,
            maxlength: 1000
        }
    },
    {
        timestamps: true
    }
);


// =========================================================
// CREATE MONGOOSE MODEL
// =========================================================

const Comment = mongoose.model(
    'Comment',
    commentSchema
);


module.exports = Comment;