// Hiển thị trang giới thiệu Về Chúng Tôi phía Client
module.exports.index = (req, res) => {
  res.render("client/pages/about/index.pug", {
    pageTitle: "Về Chúng Tôi - PetCare"
  });
};
