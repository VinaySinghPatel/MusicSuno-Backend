import express from "express";
import {
  signup,
  login,
  googleLogin,
} from "../controller/auth.controller.js";

const router = express.Router();

router.post("/signup", signup);
router.post("/login", login);
router.post("/google", googleLogin);

export default router;
