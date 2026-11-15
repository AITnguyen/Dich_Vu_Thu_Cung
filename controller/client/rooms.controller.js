const db = require("../../config/database");

const ACTIVE_OCCUPANCY_SUBQUERY = `
  SELECT COUNT(*)
  FROM SU_DUNG_PHONG s
  WHERE s.PHONG_ID = p.PHONG_ID
    AND (s.SDP_NGAYTRA IS NULL OR s.SDP_NGAYTRA > NOW())
    AND COALESCE(s.SDP_TRANGTHAI_DAT, 'DaXacNhan') NOT IN ('TuChoi', 'DaHuy', 'Huy')
    AND COALESCE(s.SDP_TRANGTHAI, 'DangThue') != 'DaTra'
`;

module.exports.index = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT p.PHONG_ID, p.PHONG_TEN, p.PHONG_SL, p.PHONG_GIANGAY,
              p.PHONG_MOTA, p.PHONG_ANH,
              (${ACTIVE_OCCUPANCY_SUBQUERY}) AS occupiedCount
       FROM PHONG p
       WHERE p.PHONG_TRANGTHAI = 'active'
       ORDER BY p.PHONG_ID DESC`,
    );

    const rooms = rows.map((room) => {
      const capacity = Number(room.PHONG_SL || 0);
      const occupied = Math.min(capacity, Number(room.occupiedCount || 0));
      const remainingCapacity = Math.max(0, capacity - occupied);
      const isFull = occupied >= capacity;

      return {
        id: room.PHONG_ID,
        name: room.PHONG_TEN,
        capacity,
        occupied,
        remainingCapacity,
        isFull,
        price: Number(room.PHONG_GIANGAY || 0).toLocaleString("vi-VN"),
        description: room.PHONG_MOTA || "",
        location: "Chi nhánh Ninh Kiều, Cần Thơ",
        image: room.PHONG_ANH || "/image/thumbnail.jpg",
      };
    });

    res.render("client/pages/rooms/index", {
      pageTitle: "Phòng lưu trú - PetCare",
      rooms,
      errorMessage: req.flash("error")[0] || "",
      successMessage: req.flash("success")[0] || "",
    });
  } catch (error) {
    console.error("Lỗi tải danh sách phòng:", error.message);
    req.flash("error", "Không thể tải danh sách phòng lưu trú.");
    res.redirect("/");
  }
};

module.exports.detail = async (req, res) => {
  try {
    const roomId = Number(req.params.id);
    if (!Number.isInteger(roomId) || roomId <= 0) {
      req.flash("error", "Mã phòng không hợp lệ.");
      return res.redirect("/rooms");
    }

    const [rows] = await db.query(
      `SELECT p.PHONG_ID, p.PHONG_TEN, p.PHONG_SL, p.PHONG_GIANGAY,
              p.PHONG_MOTA, p.PHONG_ANH,
              (${ACTIVE_OCCUPANCY_SUBQUERY}) AS occupiedCount
       FROM PHONG p
       WHERE p.PHONG_ID = ? AND p.PHONG_TRANGTHAI = 'active'`,
      [roomId],
    );

    if (!rows.length) {
      req.flash("error", "Phòng lưu trú không tồn tại hoặc đã dừng hoạt động.");
      return res.redirect("/rooms");
    }

    const item = rows[0];
    const capacity = Number(item.PHONG_SL || 0);
    const occupied = Math.min(capacity, Number(item.occupiedCount || 0));
    const remainingCapacity = Math.max(0, capacity - occupied);
    const isFull = occupied >= capacity;

    const room = {
      id: item.PHONG_ID,
      name: item.PHONG_TEN,
      capacity,
      occupied,
      remainingCapacity,
      isFull,
      price: Number(item.PHONG_GIANGAY || 0).toLocaleString("vi-VN"),
      description: item.PHONG_MOTA || "Chưa có mô tả chi tiết cho phòng lưu trú này.",
      location: "Chi nhánh Ninh Kiều, Cần Thơ",
      image: item.PHONG_ANH || "/image/thumbnail.jpg",
    };

    res.render("client/pages/rooms/detail", {
      pageTitle: `${room.name} - PetCare`,
      room,
      errorMessage: req.flash("error")[0] || "",
      successMessage: req.flash("success")[0] || "",
    });
  } catch (error) {
    console.error("Lỗi tải chi tiết phòng lưu trú:", error.message);
    req.flash("error", "Không thể tải chi tiết phòng lưu trú.");
    res.redirect("/rooms");
  }
};
