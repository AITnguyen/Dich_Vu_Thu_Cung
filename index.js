require("dotenv").config();

if (
  !process.env.VERCEL &&
  (process.env.MONGODB || "").startsWith("mongodb+srv://")
) {
  require("dns").setServers(["8.8.8.8", "1.1.1.1"]);
}

const path = require("path");
const express = require("express");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const expressSession = require("express-session");
const flash = require("connect-flash");
const clientRouter = require("./routes/client/index.router");
const adminRouter = require("./routes/admin/index.router");
const mongodb = require("./config/mongodb");
const db = require("./config/database");
const initData = require("./models/initData.model");
const { keycloak, sessionStore } = require("./config/keycloak");
const authMiddleware = require("./middleware/auth.middleware");

const app = express();
app.set("trust proxy", 1);
const port = Number(process.env.PORT) || 3000;
const sessionSecret = process.env.SESSION_SECRET;

if (!sessionSecret) {
  throw new Error("Cần khai báo SESSION_SECRET trong file .env");
}

app.use(
  helmet({
    contentSecurityPolicy: false,
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  }),
);
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "pug");
app.use(express.static(path.join(__dirname, "public")));

let initPromise = null;

function ensureInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      await db.query("SELECT 1");
      if (process.env.SKIP_DB_INIT !== "true") {
        await initData.initTables();
      }
      await mongodb.connect();
    })().catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

app.use(async (req, res, next) => {
  try {
    await ensureInitialized();
    next();
  } catch (error) {
    next(error);
  }
});
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser(process.env.COOKIE_SECRET || sessionSecret));

app.use(
  expressSession({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 24,
    },
  }),
);

app.use(keycloak.middleware());
app.use(flash());
app.use(authMiddleware.attachSessionUser);

app.use((req, res, next) => {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  if (req.path === "/booking/sepay/ipn") return next();
  const fetchSite = String(req.get("Sec-Fetch-Site") || "").toLowerCase();
  if (fetchSite === "same-origin") return next();

  const origin = req.get("Origin");
  if (!origin) return next();

  let originHost = "";
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return res.status(403).send("Yêu cầu không hợp lệ (CSRF).");
  }

  const allowedHosts = new Set();
  const addHost = (val) => {
    if (val) allowedHosts.add(String(val).trim().toLowerCase());
  };

  addHost(req.get("host"));
  for (const h of String(req.get("x-forwarded-host") || "").split(",")) {
    addHost(h);
  }
  addHost(process.env.VERCEL_URL);
  addHost(process.env.VERCEL_PROJECT_PRODUCTION_URL);

  const baseRaw = String(process.env.APP_BASE_URL || "").trim();
  if (baseRaw) {
    try {
      addHost(new URL(baseRaw).host);
    } catch {}
  }

  if (allowedHosts.has(originHost)) {
    return next();
  }
  return res.status(403).send("Yêu cầu không hợp lệ (CSRF).");
});

clientRouter(app);
adminRouter(app);

app.use((req, res) => {
  res.status(404).render("client/pages/errors/404", {
    pageTitle: "Không tìm thấy trang",
  });
});

app.use((err, req, res, next) => {
  if (err && (err.name === "MulterError" || err.code === "INVALID_FILE_TYPE")) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Ảnh tải lên vượt quá dung lượng tối đa 5MB."
        : err.message || "Ảnh tải lên không hợp lệ.";
    if (typeof req.flash === "function") {
      req.flash("error", message);
    }
    return res.redirect(req.get("Referrer") || "/admin/dashboard");
  }

  console.error("Lỗi hệ thống:", err?.message || err);
  return res.status(err?.status || 500).render("client/pages/errors/500", {
    pageTitle: "Có lỗi xảy ra",
  });
});

if (require.main === module && !process.env.VERCEL) {
  ensureInitialized()
    .then(() => {
      app.listen(port, () => {
        console.log("PetCare đang chạy tại cổng " + port);
      });
    })
    .catch((error) => {
      console.error("Không thể khởi động PetCare:", error);
      process.exit(1);
    });
}

module.exports = app;
