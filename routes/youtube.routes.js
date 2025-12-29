import express from "express";
import axios from "axios";
import ApiCache from "../model/CacheData.model.js";
import {
  BLOCK_WORDS,
  OFFICIAL_CHANNEL_KEYWORDS
} from "../utills/youtubeFilters.js";

const router = express.Router();


const CACHE_EXPIRY_TIME = 6 * 60 * 60 * 1000; // 6 hours
const ROTATION_INTERVAL = 15 * 60 * 1000; // 15 minutes

function rotateSongs(songs, offset) {
  if (!Array.isArray(songs) || songs.length === 0) return [];
  return songs.slice(offset).concat(songs.slice(0, offset));
}

function getRotationOffset(length) {
  if (!length) return 0;
  return Math.floor(Date.now() / ROTATION_INTERVAL) % length;
}



const STOP_WORDS = [
  "song", "songs", "new", "latest", "best",
  "music", "video", "official", "lyrics"
];




function getCanonicalSearchKey(query) {
  const words = query
    .toLowerCase()            
    .trim() 
    .replace(/[^a-z0-9\s]/g, "")  
    .split(/\s+/)                  
    .filter(word => !STOP_WORDS.includes(word));

  return words.join("_");
}




router.get("/search", async (req, res) => {
  const { q } = req.query;
  if (!q || typeof q !== "string" || q.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Search query is required",
      });
    }
  try {
    const canonicalKey = getCanonicalSearchKey(q);

    const CACHE_KEY = "SEARCH_" + canonicalKey;  

    const cachedData = await ApiCache.findOne({key: CACHE_KEY});
 if (cachedData) {
      const isExpired =
        Date.now() - new Date(cachedData.updatedAt).getTime() > CACHE_EXPIRY_TIME;

      if (!isExpired) {
        const offset = getRotationOffset(cachedData.data.length);
        const rotatedSongs = rotateSongs(cachedData.data, offset);

        return res.json({
          success: true,
          source: "cache",
          songs: rotatedSongs.slice(0, 40),
        });
      }
    }

    const response = await axios.get(
      "https://www.googleapis.com/youtube/v3/search",
      {
        params: {
          part: "snippet",
          q,
          type: "video",
          videoCategoryId: "10", // MUSIC ONLY
          maxResults: 50,
          key: process.env.YOUTUBE_API_KEY,
        },
      }
    );

       if (!response.data || !Array.isArray(response.data.items)) {
      return res.status(500).json({
        success: false,
        message: "Invalid YouTube API response",
      });
    }

     let songs = response.data.items.map(item => ({
      videoId: item?.id?.videoId || "",
      title: item?.snippet?.title || "",
      artist: item?.snippet?.channelTitle || "",
      thumbnail: item?.snippet?.thumbnails?.high?.url || "",
    }));

    const filteredSongs = songs.filter(song => {
      const title = song.title.toLowerCase();
      return !BLOCK_WORDS.some(word => title.includes(word));
    });

     filteredSongs.sort((a, b) => {
      const aArtist = a.artist.toLowerCase();
      const bArtist = b.artist.toLowerCase();

      const aOfficial = OFFICIAL_CHANNEL_KEYWORDS.some(ch =>
        aArtist.includes(ch)
      );
      const bOfficial = OFFICIAL_CHANNEL_KEYWORDS.some(ch =>
        bArtist.includes(ch)
      );

      return bOfficial - aOfficial;
    });

    const finalSongs =
      filteredSongs.length >= 15 ? filteredSongs : songs;


    // Save / Update cache
    await ApiCache.findOneAndUpdate(
      { key: CACHE_KEY },
      {
        key: CACHE_KEY,
        data: finalSongs,
        updatedAt: new Date(),
      },
      { upsert: true }
    );
 const offset = getRotationOffset(finalSongs.length);
    const rotatedSongs = rotateSongs(finalSongs, offset);

    res.json({
      success: true,
      source: "youtube",
      songs: rotatedSongs.slice(0, 40),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: "YouTube API error",err : err.message });
  }
});




router.get("/music", async (req, res) => {
  try {
    const CACHE_KEY = "TRENDING_MUSIC";

    // 1️⃣ Check cache first
    const cachedData = await ApiCache.findOne({ key: CACHE_KEY });

    if (cachedData) {
      const isExpired =
        Date.now() - new Date(cachedData.updatedAt).getTime() > CACHE_EXPIRY_TIME;

      if (!isExpired) {
        // 🔄 Rotate cached data (NO DB WRITE)
        const offset = getRotationOffset(cachedData.data.length);
        const rotatedSongs = rotateSongs(cachedData.data, offset);

        return res.json({
          success: true,
          source: "cache",
          songs: rotatedSongs.slice(0, 40),
        });
      }
    }

    // 2️⃣ Call YouTube API
    const response = await axios.get(
      "https://www.googleapis.com/youtube/v3/videos",
      {
        params: {
          part: "snippet",
          chart: "mostPopular",
          videoCategoryId: "10",
          regionCode: "IN",
          maxResults: 50,
          key: process.env.YOUTUBE_API_KEY,
        },
      }
    );

    // AFETY CHECK
    if (!response.data || !Array.isArray(response.data.items)) {
      return res.status(500).json({
        success: false,
        message: "Invalid YouTube API response",
      });
    }

    // 3️⃣ Map results safely
    let songs = response.data.items.map(item => ({
      videoId: item.id,
      title: item?.snippet?.title || "",
      artist: item?.snippet?.channelTitle || "",
      thumbnail: item?.snippet?.thumbnails?.high?.url || "",
    }));


    const filteredSongs = songs.filter(song => {
      const title = song.title.toLowerCase();
      return !BLOCK_WORDS.some(word => title.includes(word));
    });

    // 6️⃣ Prefer official channels
    filteredSongs.sort((a, b) => {
      const aArtist = a.artist.toLowerCase();
      const bArtist = b.artist.toLowerCase();

      const aOfficial = OFFICIAL_CHANNEL_KEYWORDS.some(ch =>
        aArtist.includes(ch)
      );
      const bOfficial = OFFICIAL_CHANNEL_KEYWORDS.some(ch =>
        bArtist.includes(ch)
      );

      return bOfficial - aOfficial;
    });

    // 7️⃣ Fallback if filtering removed too much
    const finalSongs =
      filteredSongs.length >= 15 ? filteredSongs : songs;

    // 8️⃣ Save FULL cache (50 items)
    await ApiCache.findOneAndUpdate(
      { key: CACHE_KEY },
      {
        key: CACHE_KEY,
        data: finalSongs,
        updatedAt: new Date(),
      },
      { upsert: true }
    );

    // 9️⃣ Rotate before sending response
    const offset = getRotationOffset(finalSongs.length);
    const rotatedSongs = rotateSongs(finalSongs, offset);

    res.json({
      success: true,
      source: "youtube",
      songs: rotatedSongs.slice(0, 40),
    });

  } catch (err) {
    res.status(500).json({
      success: false,
      message: "YouTube API error",
      err: err.message,
    });
  }
});









export default router;
