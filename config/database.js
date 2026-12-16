const mysql = require("mysql2/promise");

const sslEnabled = process.env.MYSQL_SSL === "true";

const db = mysql.createPool({
  host: process.env.MYSQL_HOST || process.env.HOST,
  user: process.env.MYSQL_USER || process.env.USER,
  password: process.env.MYSQL_PASSWORD || process.env.PASS,
  database: process.env.MYSQL_DATABASE || process.env.DATABASE,
  port: process.env.MYSQL_PORT || process.env.PORT_MYSQL,
  ssl: sslEnabled
    ? {
        rejectUnauthorized:
          process.env.MYSQL_SSL_REJECT_UNAUTHORIZED !== "false",
      }
    : undefined,
  dateStrings: true,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});
module.exports = db;
