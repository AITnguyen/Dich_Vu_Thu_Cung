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
    })
  : new session.MemoryStore();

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