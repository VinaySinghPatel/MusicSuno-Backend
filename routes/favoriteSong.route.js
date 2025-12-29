import express from "express";
import {
    addFavoriteSong,
    getUserFavoriteSongs,
    removeFavoriteSong,
} from "../controller/favoriteSongController.js";
import { protect } from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/addfavorite", protect, addFavoriteSong);
router.get("/getfavorite", protect, getUserFavoriteSongs);
router.delete("/removefavorite", protect, removeFavoriteSong);

export default router;