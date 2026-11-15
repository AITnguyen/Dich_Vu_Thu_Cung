module.exports.dashboard = (req, res) => {
  const user = req.authUser || {};
  const isHighest = user.isHighestAdmin !== false;

  let createdAtText = "Chưa cập nhật";
  if (user.NV_NGAYTAO) {
    const d = new Date(user.NV_NGAYTAO);
    if (!Number.isNaN(d.getTime())) {
      createdAtText = [
        String(d.getDate()).padStart(2, "0"),
        String(d.getMonth() + 1).padStart(2, "0"),
        d.getFullYear(),
      ].join("/");
    } else {
      createdAtText = String(user.NV_NGAYTAO);
    }
  }

  const profile = {
    id: user.NV_ID || "—",
    fullName: user.NV_HOTEN || "Quản trị viên",
    email: user.NV_EMAIL || "Chưa cập nhật",
    phone: user.NV_SDT || "Chưa cập nhật",
    address: user.NV_DIACHI || "Chưa cập nhật",
    avatar: user.NV_ANH || "/image/admin.jpg",
    roleTitle: isHighest ? "Quản trị viên" : user.CV_TEN || "Nhân viên",
    status: user.NV_TRANGTHAI === "active" ? "Đang hoạt động" : "Ngừng hoạt động",
    isActive: user.NV_TRANGTHAI === "active",
    createdAt: createdAtText,
  };

  res.render("admin/pages/dashboard/index", {
    pageTitle: "Trang Tổng Quan",
    path: "/dashboard",
    profile,
  });
};
