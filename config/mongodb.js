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
      .connect(process.env.MONGODB)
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
