import express from "express";
import cors from "cors";
import capsules from "./routes/capsules.js";

const app = express();
app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json({ limit: "100kb" }));
app.get("/", (req, res) => res.json({ message: "Time Bridge backend is running" }));
app.use("/api/capsules", capsules);
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ error: status < 500 ? err.message : "Internal server error" });
});
app.listen(5000, () => console.log("Backend running at http://localhost:5000"));
