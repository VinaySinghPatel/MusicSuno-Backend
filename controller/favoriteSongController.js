import FavoriteSong from "../model/FavoriteSongSchema.js";
import mongoose from "mongoose";

export const addFavoriteSong = async (req, res) => {
    try {
        // 🔐 User id comes from auth middleware
        const userId = req.user?.id;

        // ❌ Validate user authentication
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: User not authenticated",
            });
        }

        // 🎵 Song data from frontend
        const { videoId, title, thumbnail, channelName } = req.body;

        // ❌ Comprehensive validation
        if (!videoId || typeof videoId !== "string" || videoId.trim() === "") {
            return res.status(400).json({
                success: false,
                message: "Invalid or missing videoId",
            });
        }

        // 🚫 Check if song already exists
        const existingFavorite = await FavoriteSong.findOne({
            userId,
            videoId: videoId.trim(),
        });

        // 🔄 TOGGLE LOGIC: If exists, remove it. If not, add it.
        if (existingFavorite) {
            await FavoriteSong.findOneAndDelete({
                userId,
                videoId: videoId.trim(),
            });

            return res.status(200).json({
                success: true,
                message: "Song removed from favorites",
                data: null, // Indicates removal
                isFavorite: false
            });
        }

        if (!title || typeof title !== "string" || title.trim() === "") {
            return res.status(400).json({
                success: false,
                message: "Invalid or missing title",
            });
        }

        // 🔍 Validate videoId format (YouTube video IDs are typically 11 characters)
        const videoIdRegex = /^[a-zA-Z0-9_-]{11}$/;
        if (!videoIdRegex.test(videoId.trim())) {
            return res.status(400).json({
                success: false,
                message: "Invalid YouTube video ID format",
            });
        }

        // 🔍 Validate title length
        if (title.trim().length > 200) {
            return res.status(400).json({
                success: false,
                message: "Title is too long (max 200 characters)",
            });
        }

        // ✅ Save favorite song with sanitized data
        const favoriteSong = await FavoriteSong.create({
            userId,
            videoId: videoId.trim(),
            title: title.trim(),
            thumbnail: thumbnail?.trim() || null,
            channelName: channelName?.trim() || null,
        });

        return res.status(201).json({
            success: true,
            message: "Song added to favorites",
            data: favoriteSong,
            isFavorite: true
        });
    } catch (error) {
        console.error("Add/Toggle Favorite Error:", error);

        // Handle mongoose validation errors
        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Validation error",
                errors: Object.values(error.errors).map((err) => err.message),
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};


export const getUserFavoriteSongs = async (req, res) => {
    try {
        // 🔐 Logged-in user id
        const userId = req.user?.id;

        // ❌ Validate user authentication
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: User not authenticated",
            });
        }

        // 🔍 Validate userId format (if using MongoDB ObjectId)
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID format",
            });
        }

        // 📄 Pagination parameters (optional)
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const skip = (page - 1) * limit;

        // 🔍 Validate pagination parameters
        if (page < 1 || limit < 1 || limit > 100) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters (page >= 1, limit: 1-100)",
            });
        }

        // 📥 Fetch favorites with pagination (latest first)
        const favorites = await FavoriteSong.find({ userId })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(); // Use lean() for better performance

        // 📊 Get total count for pagination metadata
        const totalCount = await FavoriteSong.countDocuments({ userId });

        return res.status(200).json({
            success: true,
            count: favorites.length,
            totalCount,
            currentPage: page,
            totalPages: Math.ceil(totalCount / limit),
            data: favorites,
        });
    } catch (error) {
        console.error("Get Favorites Error:", error);

        // Handle invalid ObjectId cast errors
        if (error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid data format",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};


export const removeFavoriteSong = async (req, res) => {
    try {
        const userId = req.user?.id;
        const { videoId } = req.body;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: User not authenticated",
            });
        }

        if (!videoId) {
            return res.status(400).json({
                success: false,
                message: "Video ID is required",
            });
        }

        const deletedSong = await FavoriteSong.findOneAndDelete({
            userId,
            videoId,
        });

        if (!deletedSong) {
            return res.status(404).json({
                success: false,
                message: "Song not found in favorites",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Song removed from favorites",
        });
    } catch (error) {
        console.error("Remove Favorite Error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};