require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const expressSession = require("express-session");
const flash = require("connect-flash");
const clientRouter = require("./routes/client/index.router");
const adminRouter = require("./routes/admin/index.router");
const mongodb = require("./config/mongodb");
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

app.use(helmet({ contentSecurityPolicy: false }));
app.set("views", "./views");
app.set("view engine", "pug");
app.use(express.static(__dirname + "/public"));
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

async function startServer() {
  await initData.initTables();
  await mongodb.connect();
  app.listen(port, () => {
    console.log("PetCare đang chạy tại cổng " + port);
  });
}

startServer().catch((error) => {
  console.error("Không thể khởi động PetCare:", error);
  process.exit(1);
});
