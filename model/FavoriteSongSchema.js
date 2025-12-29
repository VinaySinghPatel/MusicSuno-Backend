import mongoose from "mongoose";

const FavoriteSongSchema = new mongoose.Schema(
  {
    // Reference to logged-in user
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true, // fast user-based queries
    },

    videoId: {
      type: String,
      required: true,
      trim: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    channelName: {
      type: String,
      trim: true,
    },

    thumbnail: {
      type: String,
      trim: true,
    },

    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

FavoriteSongSchema.index({ userId: 1, videoId: 1 }, { unique: true });

export default mongoose.model("FavoriteSong", FavoriteSongSchema);
