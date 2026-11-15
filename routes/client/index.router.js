const homeRouter = require("./home.router");
const servicesRouter = require("./services.router");
const roomsRouter = require("./rooms.router");
const aboutRouter = require("./about.router");
const authRouter = require("./auth.router");
const userRouter = require("./user.router");
const bookingRouter = require("./booking.router");

module.exports = (app) => {
  app.use("/", homeRouter);
  app.use("/services", servicesRouter);
  app.use("/rooms", roomsRouter);
  app.use("/about", aboutRouter);
  app.use("/auth", authRouter);
  app.use("/user", userRouter);
  app.use("/booking", bookingRouter);
};