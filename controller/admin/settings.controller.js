// Trang cài đặt chung cho khu vực Admin
module.exports.index = (req, res) => {
  return res.render("admin/pages/settings/index", {
    pageTitle: "Cài đặt chung",
    path: "/settings",
  });
};
