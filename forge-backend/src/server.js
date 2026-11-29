require("dotenv").config();
const http = require("http");
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const { initSocket } = require("./socket");

const app = express();
const allowedOrigins = [
  process.env.CLIENT_URL,
  "http://127.0.0.1:5500",
  "http://localhost:5500",
  "http://localhost:5173",
];

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "forge-backend" });
});
app.get("/api/labels", (req, res) =>
  res.json({ labels: require("./utils/labels").LABEL_PALETTE }),
);

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/projects", require("./routes/projectRoutes"));
app.use("/api", require("./routes/taskRoutes"));
app.use("/api", require("./routes/commentRoutes"));
app.use("/api", require("./routes/notificationRoutes"));
app.use("/api", require("./routes/overviewRoutes"));

const server = http.createServer(app);
initSocket(server);

const PORT = process.env.PORT || 8000;

connectDB().then(() => {
  server.listen(PORT, () => console.log(`Forge API on :${PORT}`));
});
