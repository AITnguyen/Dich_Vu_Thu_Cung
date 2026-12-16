const session = require("express-session");
const Keycloak = require("keycloak-connect");
const { MongoStore } = require("connect-mongo");

if (process.env.NODE_ENV === "production" && !process.env.MONGODB) {
  throw new Error("Cần khai báo MONGODB cho session store ở môi trường production.");
}

const sessionStore = process.env.MONGODB
  ? MongoStore.create({
      mongoUrl: process.env.MONGODB,
      collectionName: "sessions",
      ttl: 60 * 60 * 24,
      mongoOptions: {
        serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000,
        maxPoolSize: 5,
      },
    })
  : new session.MemoryStore();

if (typeof sessionStore.on === "function") {
  sessionStore.on("error", (err) => {
    console.error("Lỗi session store:", err?.message || err);
  });
}
if (sessionStore.clientP && typeof sessionStore.clientP.catch === "function") {
  sessionStore.clientP.catch((err) => {
    console.error("Lỗi kết nối MongoStore:", err?.message || err);
  });
}
if (
  sessionStore.collectionP &&
  typeof sessionStore.collectionP.catch === "function"
) {
  sessionStore.collectionP.catch((err) => {
    console.error("Lỗi collection MongoStore:", err?.message || err);
  });
}

const kc = {
  realm: process.env.KEYCLOAK_REALM,
  "auth-server-url": process.env.KEYCLOAK_URL,
  "ssl-required": process.env.NODE_ENV === "production" ? "external" : "none",
  resource: process.env.KEYCLOAK_CLIENT_ID,
  credentials: {
    secret: process.env.KEYCLOAK_CLIENT_SECRET,
  },
};
const keycloak = new Keycloak({ store: sessionStore }, kc);

module.exports = {
  keycloak,
  sessionStore,
  memoryStore: sessionStore,
};