const mongoose = require("mongoose");

let connectPromise = null;

module.exports.connect = async () => {
  if (!process.env.MONGODB) {
    throw new Error("Cần khai báo MONGODB trong file .env");
  }

  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!connectPromise) {
    connectPromise = mongoose
      .connect(process.env.MONGODB, {
        serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000,
        maxPoolSize: 5,
      })
      .then(() => {
        console.log("Kết nối MongoDB thành công");
      })
      .catch((error) => {
        connectPromise = null;
        throw error;
      });
  }

  await connectPromise;
};
