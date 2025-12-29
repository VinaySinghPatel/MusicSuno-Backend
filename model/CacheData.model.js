import mongoose from "mongoose";

/**
 * This schema stores cached API responses
 * so we don't call YouTube API again and again
 */
const ApiCacheSchema = new mongoose.Schema(
  {
    // Unique key to identify cache type
    // Example:
    // "TRENDING_MUSIC"
    // "SEARCH_arijit_singh"
    key: {
      type: String,
      required: true,
      unique: true,
    },

    // Actual cached data (songs list)
    data: {
      type: Array,
      required: true,
    },

    // Last time cache was updated
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false, // we control updatedAt manually
  }
);

export default mongoose.model("ApiCache", ApiCacheSchema);
