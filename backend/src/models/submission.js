const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const submissionSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'user',
      required: true,
    },

    problemId: {
      type: Schema.Types.ObjectId,
      ref: 'Problem',
      required: true,
    },

    code: {
      type: String,
      required: true,
    },

    language: {
      type: String,
      required: true,
      enum: ['javascript', 'c++', 'java'],
    },

    status: {
      type: String,
      enum: [
        "pending",
        "accepted",
        "wrong",
        "runtime_error",
        "compile_error",
        "tle",
        "mle",
        "error"
      ],
      default: 'pending',
    },

    runtime: {
      type: Number, // milliseconds
      default: 0,
    },

    memory: {
      type: Number, // KB
      default: 0,
    },

    errorMessage: {
      type: String,
      default: '',
    },

    testCasesPassed: {
      type: Number,
      default: 0,
    },

    testCasesTotal: {
      type: Number,
      default: 0,
    },

    expiresAt: {
      type: Date,
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

submissionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const Submission = mongoose.model("Submission", submissionSchema);

module.exports = Submission;
