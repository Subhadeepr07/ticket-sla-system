import { Router } from "express";
import {
  registerUser,
  loginUser,
} from "../controllers/authController";
import { authenticateToken } from "../middleware/authMiddleware";

const router = Router();

// Register user
router.post("/register", registerUser);

// Login user
router.post("/login", loginUser);

// Protected route for testing JWT
router.get("/profile", authenticateToken, (req, res) => {
  res.status(200).json({
    message: "You are authorized to access this route",
    user: (req as any).user,
  });
});

export default router;