import { Router } from "express";
import { loginUser, registerUser, getCurrentUser, logoutUser } from "../controllers/auth.controller";
import { requireAuth, limitLoginAttempts, limitRegisterAttempts } from "../middleware/auth.middleware";

const router = Router();
router.post("/login", limitLoginAttempts, loginUser);
router.post("/register", limitRegisterAttempts, registerUser);
router.get("/me", requireAuth, getCurrentUser);
router.post("/logout", requireAuth, logoutUser);
export default router;
