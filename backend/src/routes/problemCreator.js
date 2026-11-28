const express = require("express");

const adminMiddleware = require("../middleware/adminMiddleware");
const userMiddleware = require("../middleware/userMiddleware");

const {
    createProblem,
    updateProblem,
    deleteProblem,
    getProblemById,
    getAllProblem,
    addFavoriteProblem,
    removeFavoriteProblem,
    getFavoriteProblems,
} = require("../controllers/userProblem");

const problemRouter = express.Router();

// Admin routes
problemRouter.post("/create", adminMiddleware, createProblem);
problemRouter.put("/update/:id", adminMiddleware, updateProblem);
problemRouter.delete("/delete/:id", adminMiddleware, deleteProblem);

// Problem routes
problemRouter.get("/problemById/:id", userMiddleware, getProblemById);
problemRouter.get("/getAllProblem", getAllProblem);

// Favorite routes
problemRouter.post("/favorite/:id", userMiddleware, addFavoriteProblem);
problemRouter.delete("/favorite/:id", userMiddleware, removeFavoriteProblem);
problemRouter.get("/favorites", userMiddleware, getFavoriteProblems);

module.exports = problemRouter;
