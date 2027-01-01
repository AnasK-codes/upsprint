import { Router } from "express";
import { login, register, logout, exchangeCode } from "../controllers/auth.controller.js";
import { forgotPassword, resetPassword } from "../controllers/passwordReset.controller.js";
import { authLimiter, registerLimiter, passwordResetLimiter, resetEmailLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { registerBody, loginBody, exchangeBody, forgotPasswordBody, resetPasswordBody } from "../validation/schemas.js";

const router = Router();

router.post("/register", registerLimiter, validate({ body: registerBody }), register);
router.post("/login", authLimiter, validate({ body: loginBody }), login);
router.post("/exchange", authLimiter, validate({ body: exchangeBody }), exchangeCode);
router.post("/forgot-password", passwordResetLimiter, validate({ body: forgotPasswordBody }), resetEmailLimiter, forgotPassword);
router.post("/reset-password", passwordResetLimiter, validate({ body: resetPasswordBody }), resetPassword);
router.post("/logout", logout);

export default router;
