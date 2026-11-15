// [GET] /about
module.exports.index = (req, res) => {
  res.render("client/pages/about/index.pug", {
    pageTitle: "Về Chúng Tôi - PetCare"
  });
};
