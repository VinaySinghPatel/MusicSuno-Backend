import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import youtubeRoutes from "./routes/youtube.routes.js";
import connectDB from "./database.js";
import authRoutes from "./routes/auth.routes.js";
import favoriteSongRoutes from "./routes/favoriteSong.route.js";

dotenv.config();
const app = express();

connectDB();

app.use(cors());
app.use(express.json());


app.use("/api/auth", authRoutes);
app.use("/api/youtube", youtubeRoutes);
app.use("/api/favorite", favoriteSongRoutes);

app.listen(5000, () => {
  console.log("MusicSuno Server running on port 5000");
});
