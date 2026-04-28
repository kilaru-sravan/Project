const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const { all, get, run } = require("../db");
const { authenticateToken } = require("../middleware/auth");

const router = express.Router();
const EXPIRING_SOON_DAYS = 30;
const uploadsFolder = path.join(__dirname, "..", "..", "uploads");
const allowedFileTypes = [".pdf", ".png", ".jpg", ".jpeg", ".webp"];

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, uploadsFolder);
  },
  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const safeName = file.originalname
      .replace(extension, "")
      .replace(/[^a-z0-9]/gi, "-")
      .toLowerCase();
    callback(null, `user-${req.user.id}-${Date.now()}-${safeName}${extension}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!allowedFileTypes.includes(extension)) {
      return callback(new Error("Only PDF and image certificate files are allowed."));
    }
    return callback(null, true);
  }
});

function getCertificationStatus(expiryDate) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiry = new Date(`${expiryDate}T00:00:00`);
  const difference = expiry.getTime() - today.getTime();
  const daysLeft = Math.ceil(difference / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    return { status: "Expired", daysLeft };
  }

  if (daysLeft <= EXPIRING_SOON_DAYS) {
    return { status: "Expiring Soon", daysLeft };
  }

  return { status: "Valid", daysLeft };
}

function addStatus(certification) {
  return {
    ...certification,
    ...getCertificationStatus(certification.expiry_date),
    fileUrl: certification.file_path ? `/certifications/${certification.id}/file` : null
  };
}

function datesAreValid(issueDate, expiryDate) {
  const issue = new Date(`${issueDate}T00:00:00`);
  const expiry = new Date(`${expiryDate}T00:00:00`);
  return !Number.isNaN(issue.getTime()) && !Number.isNaN(expiry.getTime()) && expiry >= issue;
}

router.get("/dashboard", authenticateToken, async (req, res) => {
  try {
    const params = req.user.role === "admin" ? [] : [req.user.id];
    const where = req.user.role === "admin" ? "" : "WHERE user_id = ?";
    const rows = await all(`SELECT * FROM certifications ${where}`, params);
    const certifications = rows.map(addStatus);

    return res.json({
      totalCertifications: certifications.length,
      expiringSoon: certifications.filter((cert) => cert.status === "Expiring Soon").length,
      expired: certifications.filter((cert) => cert.status === "Expired").length
    });
  } catch (error) {
    return res.status(500).json({ message: "Could not load dashboard.", error: error.message });
  }
});

router.get("/certifications", authenticateToken, async (req, res) => {
  try {
    const search = (req.query.search || "").toLowerCase();
    const status = req.query.status || "all";

    let rows;

    if (req.user.role === "admin") {
      rows = await all(`
        SELECT c.*, u.name AS user_name, u.email AS user_email
        FROM certifications c
        JOIN users u ON u.id = c.user_id
        ORDER BY c.expiry_date ASC
      `);
    } else {
      rows = await all(
        "SELECT * FROM certifications WHERE user_id = ? ORDER BY expiry_date ASC",
        [req.user.id]
      );
    }

    let certifications = rows.map(addStatus);

    if (search) {
      certifications = certifications.filter((cert) => {
        return (
          cert.name.toLowerCase().includes(search) ||
          cert.organization.toLowerCase().includes(search) ||
          (cert.user_name || "").toLowerCase().includes(search)
        );
      });
    }

    if (status !== "all") {
      certifications = certifications.filter((cert) => {
        return cert.status.toLowerCase().replaceAll(" ", "-") === status;
      });
    }

    return res.json(certifications);
  } catch (error) {
    return res.status(500).json({ message: "Could not load certifications.", error: error.message });
  }
});

router.post("/certifications", authenticateToken, upload.single("certificate_file"), async (req, res) => {
  try {
    const { name, organization, issue_date, expiry_date } = req.body;

    if (!name || !organization || !issue_date || !expiry_date) {
      return res.status(400).json({ message: "All certification fields are required." });
    }

    if (!datesAreValid(issue_date, expiry_date)) {
      return res.status(400).json({ message: "Expiry date must be after issue date." });
    }

    const result = await run(
      `
      INSERT INTO certifications (user_id, name, organization, issue_date, expiry_date, file_path)
      VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        req.user.id,
        name.trim(),
        organization.trim(),
        issue_date,
        expiry_date,
        req.file ? req.file.filename : null
      ]
    );

    return res.status(201).json({ message: "Certification added.", id: result.lastID });
  } catch (error) {
    return res.status(500).json({ message: "Could not add certification.", error: error.message });
  }
});

router.put("/certifications/:id", authenticateToken, upload.single("certificate_file"), async (req, res) => {
  try {
    const { name, organization, issue_date, expiry_date } = req.body;
    const certificationId = req.params.id;

    if (!name || !organization || !issue_date || !expiry_date) {
      return res.status(400).json({ message: "All certification fields are required." });
    }

    if (!datesAreValid(issue_date, expiry_date)) {
      return res.status(400).json({ message: "Expiry date must be after issue date." });
    }

    const certification = await get("SELECT * FROM certifications WHERE id = ?", [
      certificationId
    ]);

    if (!certification) {
      return res.status(404).json({ message: "Certification not found." });
    }

    if (req.user.role !== "admin" && certification.user_id !== req.user.id) {
      return res.status(403).json({ message: "You can only edit your own certifications." });
    }

    let filePath = certification.file_path;

    if (req.file) {
      if (filePath) {
        const oldFile = path.join(uploadsFolder, filePath);
        if (fs.existsSync(oldFile)) {
          fs.unlinkSync(oldFile);
        }
      }
      filePath = req.file.filename;
    }

    await run(
      `
      UPDATE certifications
      SET name = ?, organization = ?, issue_date = ?, expiry_date = ?, file_path = ?
      WHERE id = ?
      `,
      [name.trim(), organization.trim(), issue_date, expiry_date, filePath, certificationId]
    );

    return res.json({ message: "Certification updated." });
  } catch (error) {
    return res.status(500).json({ message: "Could not update certification.", error: error.message });
  }
});

router.delete("/certifications/:id", authenticateToken, async (req, res) => {
  try {
    const certificationId = req.params.id;
    const certification = await get("SELECT * FROM certifications WHERE id = ?", [
      certificationId
    ]);

    if (!certification) {
      return res.status(404).json({ message: "Certification not found." });
    }

    if (req.user.role !== "admin" && certification.user_id !== req.user.id) {
      return res.status(403).json({ message: "You can only delete your own certifications." });
    }

    await run("DELETE FROM certifications WHERE id = ?", [certificationId]);

    if (certification.file_path) {
      const filePath = path.join(uploadsFolder, certification.file_path);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    return res.json({ message: "Certification deleted." });
  } catch (error) {
    return res.status(500).json({ message: "Could not delete certification.", error: error.message });
  }
});

router.get("/certifications/:id/file", authenticateToken, async (req, res) => {
  try {
    const certification = await get("SELECT * FROM certifications WHERE id = ?", [
      req.params.id
    ]);

    if (!certification || !certification.file_path) {
      return res.status(404).json({ message: "Certificate file not found." });
    }

    if (req.user.role !== "admin" && certification.user_id !== req.user.id) {
      return res.status(403).json({ message: "You can only access your own certificate files." });
    }

    const filePath = path.join(uploadsFolder, certification.file_path);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: "Certificate file is missing from storage." });
    }

    return res.sendFile(filePath);
  } catch (error) {
    return res.status(500).json({ message: "Could not open certificate file.", error: error.message });
  }
});

module.exports = router;
