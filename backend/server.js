require("dotenv").config();

const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const crypto = require("crypto");

const pool = require("./db");

const app = express();

const SECRET = "mysecretkey";

app.use(cors());
app.use(express.json());


// ================= ENCRYPT =================

const ENC_KEY = "12345678901234567890123456789012";
const IV = "1234567890123456";

function encrypt(text) {

  const cipher = crypto.createCipheriv(
    "aes-256-cbc",
    ENC_KEY,
    IV
  );

  let encrypted =
    cipher.update(text, "utf8", "hex");

  encrypted += cipher.final("hex");

  return encrypted;
}


// SAFE DECRYPT

function safeDecrypt(text) {

  try {

    const decipher =
      crypto.createDecipheriv(
        "aes-256-cbc",
        ENC_KEY,
        IV
      );

    let decrypted =
      decipher.update(
        text,
        "hex",
        "utf8"
      );

    decrypted +=
      decipher.final("utf8");

    return decrypted;

  } catch {

    return text;

  }

}


// ================= MULTER =================

const storage = multer.diskStorage({

  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },

  filename: (req, file, cb) => {
    cb(
      null,
      Date.now() +
        "-" +
        file.originalname
    );
  },

});

const upload = multer({ storage });


// ================= JWT =================

function verifyToken(req, res, next) {

  const token =
    req.headers["authorization"];

  if (!token) {
    return res.json({
      message: "No token",
    });
  }

  try {

    const verified =
      jwt.verify(
        token,
        SECRET
      );

    console.log(
      "TOKEN DATA:",
      verified
    ); // ✅ debug

    req.user = verified;

    next();

  } catch (err) {

    console.log(err);

    res.json({
      message: "Invalid token",
    });

  }

}


function verifyAdmin(
  req,
  res,
  next
) {

  console.log(
    "ROLE:",
    req.user.role
  ); // ✅ debug

  if (
    req.user.role !== "admin"
  ) {

    return res.json({
      message: "Admin only",
    });

  }

  next();

}

// ================= HOME =================

app.get("/", (req, res) => {
  res.send("Server working");
});


// ================= DASHBOARD =================

app.get(
  "/dashboard",
  verifyToken,
  (req, res) => {

    res.json({
      message: "Welcome",
      user: req.user,
    });

  }
);




// ================= REGISTER =================

app.post("/adduser", async (req, res) => {

  try {

    const { name, email, password, role } =
      req.body;

    const hash =
      await bcrypt.hash(password, 10);

    const result =
      await pool.query(
        "INSERT INTO users(name,email,password,role) VALUES($1,$2,$3,$4) RETURNING *",
        [
          name,
          email,
          hash,
          role
        ]
      );

    res.json(result.rows[0]);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: "Error adding user"
    });

  }

});

// ================= LOGIN =================

app.post(
  "/login",
  async (req, res) => {

    const {
      email,
      password,
    } = req.body;

    const result =
      await pool.query(
        "SELECT * FROM users WHERE email=$1",
        [email]
      );

    if (
      result.rows.length === 0
    )
      return res.json({
        message:
          "User not found",
      });

    const user =
      result.rows[0];

    const match =
      await bcrypt.compare(
        password,
        user.password
      );

    if (!match)
      return res.json({
        message:
          "Wrong password",
      });

    const token =
      jwt.sign(
        {
          id: user.id,
          role:
            user.role,
        },
        SECRET,
        {
          expiresIn:
            "1h",
        }
      );

    res.json({
      message:
        "Login success",
      token,
    });

  }
);


// ================= UPLOAD =================

app.post(
  "/upload",
  verifyToken,
  upload.single("file"),
  async (req, res) => {

    const filename =
      req.file.filename;

    const enc =
      encrypt(filename);

    await pool.query(
      "INSERT INTO files(filename,userid) VALUES($1,$2)",
      [
        enc,
        req.user.id,
      ]
    );

    res.json({
      message:
        "Uploaded",
    });

  }
);


// ================= MY FILES =================

app.get(
  "/myfiles",
  verifyToken,
  async (req, res) => {

    const result =
      await pool.query(
        "SELECT * FROM files WHERE userid=$1",
        [req.user.id]
      );

    const files =
      result.rows.map(
        (f) => ({
          id: f.id,
          filename:
            safeDecrypt(
              f.filename
            ),
        })
      );

    res.json(files);

  }
);


// ================= ADMIN =================

app.get(
  "/allfiles",
  verifyToken,
  verifyAdmin,
  async (req, res) => {

    const result =
      await pool.query(
        "SELECT * FROM files"
      );

    const files =
      result.rows.map(
        (f) => ({
          id: f.id,
          filename:
            safeDecrypt(
              f.filename
            ),
        })
      );

    res.json(files);

  }
);


// ================= DOWNLOAD =================

app.get(
  "/download/:filename",
  async (req, res) => {

    let token =
      req.headers["authorization"];

    if (!token)
      token =
        req.query.token;

    const user =
      jwt.verify(
        token,
        SECRET
      );

    const result =
      await pool.query(
        "SELECT * FROM files"
      );

    const file =
      result.rows.find(
        (f) =>
          safeDecrypt(
            f.filename
          ) ===
          req.params
            .filename
      );

    if (!file)
      return res.json({
        message:
          "Not found",
      });

    if (
      file.userid !==
        user.id &&
      user.role !==
        "admin"
    ) {
      return res.json({
        message:
          "Not allowed",
      });
    }

    res.download(
      __dirname +
        "/uploads/" +
        safeDecrypt(
          file.filename
        )
    );

  }
);


// ================= DELETE =================

app.delete(
  "/delete/:filename",
  verifyToken,
  async (req, res) => {

    const result =
      await pool.query(
        "SELECT * FROM files"
      );

    const file =
      result.rows.find(
        (f) =>
          safeDecrypt(
            f.filename
          ) ===
          req.params
            .filename
      );

    if (!file)
      return res.json({
        message:
          "Not found",
      });

    await pool.query(
      "DELETE FROM files WHERE id=$1",
      [file.id]
    );

    res.json({
      message:
        "Deleted",
    });

  }
);


// ================= START =================

app.listen(
  process.env.PORT,
  () => {

    console.log(
      "Server running on",
      process.env.PORT
    );

  }
);