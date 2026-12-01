require("dotenv").config();
const express = require("express");
const sql = require("mssql");
const bcrypt = require("bcryptjs");
const path = require("path");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const pool = new sql.ConnectionPool({
  server: process.env.DB_SERVER,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  options: { encrypt: false, trustServerCertificate: true },
});
const ready = pool
  .connect()
  .then(() => console.log("Connected to SQL Server"))
  .catch((err) => console.error("Database connection failed:", err.message));

const STUDENT_ID_RE = /^[A-Za-z]{2,8}\d{3,6}\/\d{2}$/;

// POST /api/register
app.post("/api/register", async (req, res) => {
  const { fullName, gender, studentId, password } = req.body;
  const normalizedId = (studentId || "").trim().toUpperCase();
  const errors = {};

  if (!fullName || fullName.trim().length < 3)
    errors.fullName = "Enter your full name (at least 3 characters).";
  if (!["Male", "Female"].includes(gender))
    errors.gender = "Select your gender.";
  if (!STUDENT_ID_RE.test(normalizedId))
    errors.studentId = "Enter a valid Student ID, like UGPR0912/15.";
  if (!password || password.length < 8)
    errors.password = "Use at least 8 characters.";
  if (Object.keys(errors).length)
    return res
      .status(400)
      .json({ message: "Please fix the highlighted fields.", errors });

  try {
    await ready;
    const hash = await bcrypt.hash(password, 10);
    await pool
      .request()
      .input("full_name", sql.NVarChar(100), fullName.trim())
      .input("gender", sql.NVarChar(10), gender)
      .input("student_id", sql.NVarChar(50), normalizedId)
      .input("password", sql.NVarChar(255), hash)
      .query(
        "INSERT INTO student_info (full_name, gender, student_id, password) VALUES (@full_name, @gender, @student_id, @password)",
      );
    res.status(201).json({ message: "Account created successfully." });
  } catch (err) {
    if (err.number === 2627 || err.number === 2601)
      return res.status(409).json({
        message: "This Student ID is already registered.",
        errors: {
          studentId: "This Student ID is already registered. Try signing in.",
        },
      });
    console.error(err);
    res
      .status(500)
      .json({ message: "Something went wrong on our side. Please try again." });
  }
});

// POST /api/login
app.post("/api/login", async (req, res) => {
  const { studentId, password } = req.body;
  const normalizedId = (studentId || "").trim().toUpperCase();

  if (!STUDENT_ID_RE.test(normalizedId) || !password)
    return res
      .status(400)
      .json({ message: "Enter your Student ID and password." });
  try {
    await ready;
    const result = await pool
      .request()
      .input("student_id", sql.NVarChar(50), normalizedId)
      .query(
        "SELECT full_name, student_id, password FROM student_info WHERE student_id = @student_id",
      );
    const user = result.recordset[0];
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res
        .status(401)
        .json({ message: "Student ID or password is incorrect." });
    res.json({
      message: "Signed in.",
      fullName: user.full_name,
      studentId: user.student_id,
    });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ message: "Something went wrong on our side. Please try again." });
  }
});

// POST /api/forgot-password (studentId + new password)
app.post("/api/forgot-password", async (req, res) => {
  const { studentId, password } = req.body;
  const normalizedId = (studentId || "").trim().toUpperCase();

  if (!STUDENT_ID_RE.test(normalizedId) || !password || password.length < 8)
    return res.status(400).json({
      message:
        "Enter a valid Student ID and a new password of at least 8 characters.",
    });
  try {
    await ready;
    const hash = await bcrypt.hash(password, 10);
    const result = await pool
      .request()
      .input("student_id", sql.NVarChar(50), normalizedId)
      .input("password", sql.NVarChar(255), hash)
      .query(
        "UPDATE student_info SET password = @password WHERE student_id = @student_id",
      );
    if (result.rowsAffected[0] === 0)
      return res
        .status(404)
        .json({ message: "No account was found with this Student ID." });
    res.json({ message: "Password updated successfully." });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ message: "Something went wrong on our side. Please try again." });
  }
});

app.get("/", (req, res) => res.redirect("/login.html"));
app.listen(process.env.PORT || 3000, () =>
  console.log(
    "Server running on http://localhost:" + (process.env.PORT || 3000),
  ),
);
