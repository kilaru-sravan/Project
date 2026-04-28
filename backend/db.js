const path = require("path");
const fs = require("fs");
const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcrypt");

const databaseFolder = path.join(__dirname, "..", "database");
const databasePath = path.join(databaseFolder, "certifications.db");
const uploadsFolder = path.join(__dirname, "..", "uploads");

if (!fs.existsSync(databaseFolder)) {
  fs.mkdirSync(databaseFolder, { recursive: true });
}

if (!fs.existsSync(uploadsFolder)) {
  fs.mkdirSync(uploadsFolder, { recursive: true });
}

const db = new sqlite3.Database(databasePath);

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function callback(error) {
      if (error) {
        reject(error);
      } else {
        resolve(this);
      }
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => {
      if (error) {
        reject(error);
      } else {
        resolve(row);
      }
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (error, rows) => {
      if (error) {
        reject(error);
      } else {
        resolve(rows);
      }
    });
  });
}

async function initializeDatabase() {
  await run("PRAGMA foreign_keys = ON");

  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS certifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      organization TEXT NOT NULL,
      issue_date TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      file_path TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  const certificationColumns = await all("PRAGMA table_info(certifications)");
  const hasFilePath = certificationColumns.some((column) => column.name === "file_path");

  if (!hasFilePath) {
    await run("ALTER TABLE certifications ADD COLUMN file_path TEXT");
  }

  const adminEmail = "admin@example.com";
  const existingAdmin = await get("SELECT id, password FROM users WHERE email = ?", [adminEmail]);

  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash("Admin@12345", 10);
    await run(
      "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
      ["System Admin", adminEmail, hashedPassword, "admin"]
    );
  } else if (!existingAdmin.password.startsWith("$2")) {
    const hashedPassword = await bcrypt.hash("Admin@12345", 10);
    await run("UPDATE users SET password = ?, role = ? WHERE id = ?", [
      hashedPassword,
      "admin",
      existingAdmin.id
    ]);
  }

  const demoUserEmail = "user@example.com";
  let demoUser = await get("SELECT id FROM users WHERE email = ?", [demoUserEmail]);

  if (!demoUser) {
    const hashedPassword = await bcrypt.hash("User@12345", 10);
    const result = await run(
      "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
      ["Demo User", demoUserEmail, hashedPassword, "user"]
    );
    demoUser = { id: result.lastID };
  }

  const realisticUsers = [
    ["Priya Sharma", "priya.sharma@example.com"],
    ["Rahul Verma", "rahul.verma@example.com"]
  ];

  for (const [name, email] of realisticUsers) {
    const existingUser = await get("SELECT id FROM users WHERE email = ?", [email]);
    if (!existingUser) {
      const hashedPassword = await bcrypt.hash("User@12345", 10);
      await run(
        "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
        [name, email, hashedPassword, "user"]
      );
    }
  }

  const sampleCertificateFile = "sample-certificate.pdf";
  const sampleCertificatePath = path.join(uploadsFolder, sampleCertificateFile);
  if (!fs.existsSync(sampleCertificatePath)) {
    fs.writeFileSync(
      sampleCertificatePath,
      "Sample certificate file for project demonstration. Replace with a real PDF or image when using the system."
    );
  }

  const existingCertificate = await get("SELECT id FROM certifications LIMIT 1");
  if (!existingCertificate) {
    const priya = await get("SELECT id FROM users WHERE email = ?", ["priya.sharma@example.com"]);
    const rahul = await get("SELECT id FROM users WHERE email = ?", ["rahul.verma@example.com"]);

    const sampleCertifications = [
      [demoUser.id, "AWS Certified Cloud Practitioner", "Amazon Web Services", "2025-05-15", "2026-05-15", sampleCertificateFile],
      [demoUser.id, "Google Data Analytics Certificate", "Google Career Certificates", "2025-01-20", "2027-01-20", null],
      [demoUser.id, "Certified ScrumMaster", "Scrum Alliance", "2024-03-30", "2026-03-30", null],
      [priya.id, "Microsoft Azure Fundamentals", "Microsoft", "2025-09-10", "2026-09-10", sampleCertificateFile],
      [rahul.id, "Cisco CCNA", "Cisco", "2023-11-05", "2026-05-05", null]
    ];

    for (const certificate of sampleCertifications) {
      await run(
        "INSERT INTO certifications (user_id, name, organization, issue_date, expiry_date, file_path) VALUES (?, ?, ?, ?, ?, ?)",
        certificate
      );
    }
  }
  const navyathaEmail = "navya@gmail.com";
  let navyathaUser = await get("SELECT id FROM users WHERE email = ?", [navyathaEmail]);

  const navyathaPassword = await bcrypt.hash("Navya@12345", 10);
  if (!navyathaUser) {
    const result = await run(
      "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
      ["Navyatha Makineni", navyathaEmail, navyathaPassword, "user"]
    );
    navyathaUser = { id: result.lastID };
  } else {
    await run(
      "UPDATE users SET name = ?, password = ?, role = ? WHERE email = ?",
      ["Navyatha Makineni", navyathaPassword, "user", navyathaEmail]
    );
  }

  const navyathaCertificateSources = [
    ["C:\\Users\\Makineni Navyatha\\Documents\\Certificates\\IBM Python for data science certificate.pdf", "navya-ibm-python-data-science.pdf"],
    ["C:\\Users\\Makineni Navyatha\\Documents\\Certificates\\javascript_intermediate certificate.pdf", "navya-javascript-intermediate.pdf"],
    ["C:\\Users\\Makineni Navyatha\\Documents\\Certificates\\nodejs_intermediate certificate.pdf", "navya-nodejs-intermediate.pdf"],
    ["C:\\Users\\Makineni Navyatha\\Documents\\Certificates\\oracle certificate.pdf", "navya-oracle-database.pdf"]
  ];

  for (const [source, filename] of navyathaCertificateSources) {
    const destination = path.join(uploadsFolder, filename);
    if (!fs.existsSync(destination) && fs.existsSync(source)) {
      fs.copyFileSync(source, destination);
    }
  }

  const navyathaCertifications = [
    [navyathaUser.id, "IBM Python for Data Science", "IBM Skills Network", "2025-08-12", "2028-08-12", "navya-ibm-python-data-science.pdf"],
    [navyathaUser.id, "JavaScript Intermediate", "HackerRank", "2024-12-20", "2026-05-18", "navya-javascript-intermediate.pdf"],
    [navyathaUser.id, "Node.js Intermediate", "HackerRank", "2024-06-10", "2026-04-20", "navya-nodejs-intermediate.pdf"],
    [navyathaUser.id, "Oracle Database Certification", "Oracle University", "2023-02-05", "2025-12-31", "navya-oracle-database.pdf"]
  ];

  for (const certificate of navyathaCertifications) {
    const existingNavyathaCertificate = await get(
      "SELECT id FROM certifications WHERE user_id = ? AND name = ?",
      [certificate[0], certificate[1]]
    );

    if (!existingNavyathaCertificate) {
      await run(
        "INSERT INTO certifications (user_id, name, organization, issue_date, expiry_date, file_path) VALUES (?, ?, ?, ?, ?, ?)",
        certificate
      );
    }
  }
}

module.exports = {
  db,
  run,
  get,
  all,
  initializeDatabase
};



