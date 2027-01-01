import { Router } from "express";
import { authenticate, optionalAuthenticate } from "../middleware/auth.middleware.js";
import { handleCheckLimiter, ownershipLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { getProfile, updateProfile, advanceOnboarding, checkPlatformHandle, connectAccount, getAccountStatus, disconnectAccount, getAccounts, getUserActivity, getUserProgress, getUserBadges, getGoals, addGoal, editGoal, removeGoal, freezeStreak, updateLeaderboardVisibility, changeAccountHandle, startAccountVerification, verifyAccount } from "../controllers/user.controller.js";
import { updateProfileBody, onboardingBody, visibilityBody, connectAccountBody, idParams, changeAccountHandleBody, progressQuery, goalBody, goalTargetBody, streakFreezeBody } from "../validation/schemas.js";

const router = Router();

/* GET current user */
router.get("/me", authenticate, getProfile);

/* PUT update user profile */
router.put("/me", authenticate, validate({ body: updateProfileBody }), updateProfile);

router.patch("/onboarding", authenticate, validate({ body: onboardingBody }), advanceOnboarding);

router.post("/accounts/check", authenticate, handleCheckLimiter, validate({ body: connectAccountBody }), checkPlatformHandle);

/* PATCH update leaderboard visibility */
router.patch("/leaderboard-visibility", authenticate, validate({ body: visibilityBody }), updateLeaderboardVisibility);

/* POST connect a coding account */
router.post("/accounts/connect", authenticate, handleCheckLimiter, validate({ body: connectAccountBody }), connectAccount);

router.patch("/accounts/:id/handle", authenticate, ownershipLimiter,
  validate({ params: idParams, body: changeAccountHandleBody }), changeAccountHandle);
router.post("/accounts/:id/verification/challenge", authenticate, ownershipLimiter,
  validate({ params: idParams }), startAccountVerification);
router.post("/accounts/:id/verification/confirm", authenticate, ownershipLimiter,
  validate({ params: idParams }), verifyAccount);

/* DELETE disconnect a coding account */
router.delete("/accounts/:id", authenticate, validate({ params: idParams }), disconnectAccount);

router.get("/accounts/:id/status", authenticate, validate({ params: idParams }), getAccountStatus);

/* GET connected accounts */
router.get("/accounts", authenticate, getAccounts);

/* GET user activity feed */
router.get("/activity", authenticate, getUserActivity);

router.get("/:id/badges", optionalAuthenticate, validate({ params: idParams }), getUserBadges);

/* Goals and streak freezes (own account only) */
router.get("/me/goals", authenticate, getGoals);
router.post("/me/goals", authenticate, validate({ body: goalBody }), addGoal);
router.patch("/me/goals/:id", authenticate, validate({ params: idParams, body: goalTargetBody }), editGoal);
router.delete("/me/goals/:id", authenticate, validate({ params: idParams }), removeGoal);
router.post("/me/streak-freeze", authenticate, validate({ body: streakFreezeBody }), freezeStreak);

/* GET progress dashboard data: yourself in full, other users only when public */
router.get("/:id/progress", optionalAuthenticate, validate({ params: idParams, query: progressQuery }), getUserProgress);

export default router;
