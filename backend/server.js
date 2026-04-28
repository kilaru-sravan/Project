const path = require("path");
const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/auth");
const certificationRoutes = require("./routes/certifications");
const adminRoutes = require("./routes/admin");
const { initializeDatabase } = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;
const frontendPath = path.join(__dirname, "..", "frontend");

app.use(cors());
app.use(express.json());
app.use(express.static(frontendPath));

app.use(authRoutes);
app.use(certificationRoutes);
app.use(adminRoutes);

app.get("/", (req, res) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});

app.use((error, _req, res, _next) => {
  if (error) {
    return res.status(400).json({
      message: error.message || "Request failed."
    });
  }

  return res.status(500).json({ message: "Unknown server error." });
});

initializeDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server is running at http://localhost:${PORT}`);
      console.log("Default admin: admin@example.com / Admin@12345");
    });
  })
  .catch((error) => {
    console.error("Database initialization failed:", error);
    process.exit(1);
  });
