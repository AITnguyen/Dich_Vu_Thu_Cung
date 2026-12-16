// Thống kê doanh thu và lượt sử dụng dịch vụ, phòng lưu trú cho Dashboard Admin
const db = require("../../config/database");

function formatCurrency(amount) {
  return `${Number(amount || 0).toLocaleString("vi-VN")}đ`;
}

function calcRevenueChange(current, prev) {
  if (prev === 0 && current === 0) {
    return { trend: "same", text: "0% so với tháng trước" };
  }
  if (prev === 0 && current > 0) {
    return {
      trend: "up",
      text: "+100% so với tháng trước",
    };
  }
  const percent = Math.round(((current - prev) / prev) * 1000) / 10;
  return {
    trend: percent > 0 ? "up" : percent < 0 ? "down" : "same",
    text: `${percent > 0 ? "+" : ""}${percent}% so với tháng trước`,
  };
}

function calcUsageDiff(currentCount, prevCount) {
  const diff = currentCount - prevCount;
  if (diff > 0) {
    const diffText =
      prevCount === 0
        ? `+${diff} lượt`
        : `+${diff} lượt (+${Math.round((diff / prevCount) * 100)}%)`;
    return { diff, trend: "up", diffText };
  }
  if (diff < 0) {
    const pct = Math.round((diff / prevCount) * 100);
    return { diff, trend: "down", diffText: `${diff} lượt (${pct}%)` };
  }
  return { diff: 0, trend: "same", diffText: "Không đổi (0)" };
}

const START_YEAR = 2024;

function buildYearList(currentYear, extraYears = []) {
  const minYear = Math.min(START_YEAR, currentYear);
  const yearSet = new Set();
  for (let y = currentYear; y >= minYear; y--) {
    yearSet.add(y);
  }
  for (const extra of extraYears) {
    if (Number.isInteger(extra) && extra > currentYear) {
      yearSet.add(extra);
    }
  }
  return Array.from(yearSet).sort((a, b) => b - a);
}

function monthRange(year, month) {
  const start = `${year}-${String(month).padStart(2, "0")}-01 00:00:00`;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const end = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01 00:00:00`;
  return [start, end];
}

module.exports.dashboard = async (req, res) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const parsedMonth = Number(req.query.month);
  const month =
    Number.isInteger(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12
      ? parsedMonth
      : currentMonth;

  const parsedYear = Number(req.query.year);
  const sort = req.query.sort === "asc" ? "asc" : "desc";
  let years = buildYearList(currentYear);
  let year = currentYear;
  const fallbackPrevMonth = month === 1 ? 12 : month - 1;
  const fallbackPrevYear = month === 1 ? year - 1 : year;
  let prevLabel = `${fallbackPrevMonth}/${fallbackPrevYear}`;

  try {
    const [futureYearRows] = await db.query(
      `SELECT DISTINCT y AS year
       FROM (
         SELECT YEAR(SDDV_NGAYSUDUNG) AS y
         FROM SU_DUNG_DICH_VU
         WHERE YEAR(SDDV_NGAYSUDUNG) > ?
           AND COALESCE(SDDV_TRANGTHAI_DAT, 'DaXacNhan') NOT IN ('TuChoi', 'DaHuy', 'Huy')
         UNION
         SELECT YEAR(SDP_NGAYNHAN) AS y
         FROM SU_DUNG_PHONG
         WHERE YEAR(SDP_NGAYNHAN) > ?
           AND COALESCE(SDP_TRANGTHAI_DAT, 'DaXacNhan') NOT IN ('TuChoi', 'DaHuy', 'Huy')
         UNION
         SELECT YEAR(HD_NGAYLAP) AS y
         FROM HOA_DON
         WHERE YEAR(HD_NGAYLAP) > ?
       ) AS future_years
       ORDER BY y DESC`,
      [currentYear, currentYear, currentYear],
    );

    years = buildYearList(
      currentYear,
      futureYearRows.map((row) => Number(row.year)),
    );
    year = years.includes(parsedYear) ? parsedYear : currentYear;

    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    prevLabel = `${prevMonth}/${prevYear}`;

    const yearStart = `${year}-01-01 00:00:00`;
    const yearEnd = `${year + 1}-01-01 00:00:00`;
    const [currStart, currEnd] = monthRange(year, month);
    const [prevStart, prevEnd] = monthRange(prevYear, prevMonth);

    const [
      [yearlyRevenueRows],
      [prevRevenueRows],
      [serviceUsageRows],
      [roomUsageRows],
    ] = await Promise.all([
      db.query(
        `SELECT month, SUM(serviceRev) AS serviceRevenue, SUM(roomRev) AS roomRevenue
         FROM (
           SELECT MONTH(COALESCE(h.HD_NGAYLAP, s.SDDV_NGAYDAT, s.SDDV_NGAYSUDUNG)) AS month,
                  COALESCE(s.SDDV_THANHTIEN, 0) AS serviceRev,
                  0 AS roomRev
           FROM SU_DUNG_DICH_VU s
           LEFT JOIN HOA_DON h
             ON h.HD_LOAI = 'service' AND h.HD_MA_LICH = s.SDDV_ID
           WHERE COALESCE(h.HD_NGAYLAP, s.SDDV_NGAYDAT, s.SDDV_NGAYSUDUNG) >= ?
             AND COALESCE(h.HD_NGAYLAP, s.SDDV_NGAYDAT, s.SDDV_NGAYSUDUNG) < ?
             AND s.SDDV_THANHTOAN = 'DaThanhToan'
             AND COALESCE(s.SDDV_TRANGTHAI_DAT, 'DaXacNhan') NOT IN ('TuChoi', 'DaHuy', 'Huy')
           UNION ALL
           SELECT MONTH(COALESCE(h.HD_NGAYLAP, s.SDP_NGAYDAT, s.SDP_NGAYNHAN)) AS month,
                  0 AS serviceRev,
                  COALESCE(s.SDP_TONGTIEN, 0) AS roomRev
           FROM SU_DUNG_PHONG s
           LEFT JOIN HOA_DON h
             ON h.HD_LOAI = 'room' AND h.HD_MA_LICH = s.SDP_ID
           WHERE COALESCE(h.HD_NGAYLAP, s.SDP_NGAYDAT, s.SDP_NGAYNHAN) >= ?
             AND COALESCE(h.HD_NGAYLAP, s.SDP_NGAYDAT, s.SDP_NGAYNHAN) < ?
             AND s.SDP_THANHTOAN = 'DaThanhToan'
             AND COALESCE(s.SDP_TRANGTHAI_DAT, 'DaXacNhan') NOT IN ('TuChoi', 'DaHuy', 'Huy')
         ) AS monthly
         GROUP BY month`,
        [yearStart, yearEnd, yearStart, yearEnd],
      ),
      db.query(
        `SELECT COALESCE(SUM(rev), 0) AS total
         FROM (
           SELECT s.SDDV_THANHTIEN AS rev
           FROM SU_DUNG_DICH_VU s
           LEFT JOIN HOA_DON h
             ON h.HD_LOAI = 'service' AND h.HD_MA_LICH = s.SDDV_ID
           WHERE COALESCE(h.HD_NGAYLAP, s.SDDV_NGAYDAT, s.SDDV_NGAYSUDUNG) >= ?
             AND COALESCE(h.HD_NGAYLAP, s.SDDV_NGAYDAT, s.SDDV_NGAYSUDUNG) < ?
             AND s.SDDV_THANHTOAN = 'DaThanhToan'
             AND COALESCE(s.SDDV_TRANGTHAI_DAT, 'DaXacNhan') NOT IN ('TuChoi', 'DaHuy', 'Huy')
           UNION ALL
           SELECT s.SDP_TONGTIEN AS rev
           FROM SU_DUNG_PHONG s
           LEFT JOIN HOA_DON h
             ON h.HD_LOAI = 'room' AND h.HD_MA_LICH = s.SDP_ID
           WHERE COALESCE(h.HD_NGAYLAP, s.SDP_NGAYDAT, s.SDP_NGAYNHAN) >= ?
             AND COALESCE(h.HD_NGAYLAP, s.SDP_NGAYDAT, s.SDP_NGAYNHAN) < ?
             AND s.SDP_THANHTOAN = 'DaThanhToan'
             AND COALESCE(s.SDP_TRANGTHAI_DAT, 'DaXacNhan') NOT IN ('TuChoi', 'DaHuy', 'Huy')
         ) AS prev_rev`,
        [prevStart, prevEnd, prevStart, prevEnd],
      ),
      db.query(
        `SELECT
           d.DV_ID AS id,
           d.DV_TEN AS name,
           COALESCE(SUM(CASE
             WHEN s.SDDV_NGAYSUDUNG >= ? AND s.SDDV_NGAYSUDUNG < ?
               AND COALESCE(s.SDDV_TRANGTHAI_DAT, 'DaXacNhan') IN ('DaXacNhan', 'DaHoanThanh')
             THEN 1 ELSE 0
           END), 0) AS currentCount,
           COALESCE(SUM(CASE
             WHEN s.SDDV_NGAYSUDUNG >= ? AND s.SDDV_NGAYSUDUNG < ?
               AND COALESCE(s.SDDV_TRANGTHAI_DAT, 'DaXacNhan') IN ('DaXacNhan', 'DaHoanThanh')
             THEN 1 ELSE 0
           END), 0) AS prevCount
         FROM DICH_VU d
         LEFT JOIN SU_DUNG_DICH_VU s
           ON s.DV_ID = d.DV_ID
           AND s.SDDV_NGAYSUDUNG >= ? AND s.SDDV_NGAYSUDUNG < ?
         GROUP BY d.DV_ID, d.DV_TEN, d.DV_TRANGTHAI
         HAVING d.DV_TRANGTHAI = 'active' OR currentCount > 0 OR prevCount > 0`,
        [currStart, currEnd, prevStart, prevEnd, prevStart, currEnd],
      ),
      db.query(
        `SELECT
           p.PHONG_ID AS id,
           p.PHONG_TEN AS name,
           COALESCE(SUM(CASE
             WHEN s.SDP_NGAYNHAN >= ? AND s.SDP_NGAYNHAN < ?
               AND COALESCE(s.SDP_TRANGTHAI_DAT, 'DaXacNhan') IN ('DaXacNhan', 'DaHoanThanh')
             THEN 1 ELSE 0
           END), 0) AS currentCount,
           COALESCE(SUM(CASE
             WHEN s.SDP_NGAYNHAN >= ? AND s.SDP_NGAYNHAN < ?
               AND COALESCE(s.SDP_TRANGTHAI_DAT, 'DaXacNhan') IN ('DaXacNhan', 'DaHoanThanh')
             THEN 1 ELSE 0
           END), 0) AS prevCount
         FROM PHONG p
         LEFT JOIN SU_DUNG_PHONG s
           ON s.PHONG_ID = p.PHONG_ID
           AND s.SDP_NGAYNHAN >= ? AND s.SDP_NGAYNHAN < ?
         GROUP BY p.PHONG_ID, p.PHONG_TEN, p.PHONG_TRANGTHAI
         HAVING p.PHONG_TRANGTHAI = 'active' OR currentCount > 0 OR prevCount > 0`,
        [currStart, currEnd, prevStart, prevEnd, prevStart, currEnd],
      ),
    ]);

    const serviceByMonth = Array(12).fill(0);
    const roomByMonth = Array(12).fill(0);
    for (const row of yearlyRevenueRows) {
      const idx = Number(row.month) - 1;
      if (idx >= 0 && idx < 12) {
        serviceByMonth[idx] = Number(row.serviceRevenue || 0);
        roomByMonth[idx] = Number(row.roomRevenue || 0);
      }
    }

    const monthlyTotals = serviceByMonth.map((sv, idx) => sv + roomByMonth[idx]);
    const serviceRevenue = serviceByMonth[month - 1] || 0;
    const roomRevenue = roomByMonth[month - 1] || 0;
    const currentRevenue = serviceRevenue + roomRevenue;
    const prevRevenue = Number(prevRevenueRows[0]?.total || 0);

    const summary = {
      currentRevenueText: formatCurrency(currentRevenue),
      prevRevenueText: formatCurrency(prevRevenue),
      serviceRevenueText: formatCurrency(serviceRevenue),
      roomRevenueText: formatCurrency(roomRevenue),
      revenueChange: calcRevenueChange(currentRevenue, prevRevenue),
    };

    const mapUsageItem = (row, typeLabel) => {
      const curr = Number(row.currentCount || 0);
      const prev = Number(row.prevCount || 0);
      return {
        id: row.id,
        name: row.name,
        typeLabel,
        currentCount: curr,
        prevCount: prev,
        ...calcUsageDiff(curr, prev),
      };
    };

    const usageItems = [
      ...serviceUsageRows.map((row) => mapUsageItem(row, "Dịch vụ")),
      ...roomUsageRows.map((row) => mapUsageItem(row, "Phòng lưu trú")),
    ].sort((a, b) =>
      sort === "asc"
        ? a.currentCount - b.currentCount || a.name.localeCompare(b.name, "vi")
        : b.currentCount - a.currentCount || a.name.localeCompare(b.name, "vi"),
    );

    const totalUsageCount = usageItems.reduce(
      (sum, item) => sum + item.currentCount,
      0,
    );

    const chartData = {
      labels: Array.from({ length: 12 }, (_, i) => `T${i + 1}`),
      values: monthlyTotals,
      selectedIndex: month - 1,
    };

    return res.render("admin/pages/dashboard/index", {
      pageTitle: "Trang Tổng Quan",
      path: "/dashboard",
      selectedMonth: month,
      selectedYear: year,
      prevLabel,
      sort,
      years,
      summary,
      chartData,
      usageItems,
      totalUsageCount,
    });
  } catch (error) {
    console.error("Lỗi tải dữ liệu Dashboard:", error.message);
    return res.render("admin/pages/dashboard/index", {
      pageTitle: "Trang Tổng Quan",
      path: "/dashboard",
      selectedMonth: month,
      selectedYear: year,
      prevLabel,
      sort,
      years,
      summary: {
        currentRevenueText: "0đ",
        prevRevenueText: "0đ",
        serviceRevenueText: "0đ",
        roomRevenueText: "0đ",
        revenueChange: { trend: "same", text: "0% so với tháng trước" },
      },
      chartData: {
        labels: Array.from({ length: 12 }, (_, i) => `T${i + 1}`),
        values: Array(12).fill(0),
        selectedIndex: month - 1,
      },
      usageItems: [],
      totalUsageCount: 0,
    });
  }
};
