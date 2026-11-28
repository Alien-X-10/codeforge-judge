const mongoose = require('mongoose');

const { Schema } = mongoose;

const discussionSchema = new Schema(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'user',
            required: true
        },

        problemId: {
            type: Schema.Types.ObjectId,
            ref: 'Problem',
            required: true
        },

        content: {
            type: String,
            required: true,
            trim: true,
            minlength: 5,
            maxlength: 2000
        }
    },
    {
        timestamps: true
    }
);


// Create Mongoose model
const Discussion = mongoose.model(
    'Discussion',
    discussionSchema
);


module.exports = Discussion;