// ==========================================
// 1. SHOW ALERT (Tự động ẩn thông báo)
// ==========================================
const showAlerts = document.querySelectorAll("[show-alert]");
showAlerts.forEach((alert) => {
  const time = parseInt(alert.getAttribute("data-time"), 10) || 3000;
  setTimeout(() => {
    alert.classList.add("hidden");
    alert.style.display = "none";
  }, time);
});

// ==========================================
// 2. PREVIEW IMAGE (Xem trước ảnh khi tải lên)
// ==========================================
const previewImage = document.querySelector("[preview-image]");
if (previewImage) {
  const preview = document.querySelector("[preview]");

  previewImage.addEventListener("change", () => {
    const [file] = previewImage.files;
    if (file) {
      preview.classList.remove("hidden");
      preview.src = URL.createObjectURL(file);
    }
  });
}

// ==========================================
// 3. FORMAT PRICE (Định dạng giá tiền VND/USD)
// ==========================================
const formatPrice = document.querySelectorAll(".format-price");
if (formatPrice) {
  formatPrice.forEach((item) => {
    const priceNew = new Intl.NumberFormat("en-US").format(item.innerHTML);
    item.innerHTML = priceNew;
  });
}

// ==========================================
// 4. PAGINATION (Phân trang)
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  // ==========================================
  // PAGINATION (Phân trang)
  // ==========================================
  const pagination = document.querySelector("[pagination]");
  if (pagination) {
    let url = new URL(window.location.href);
    const pageButtons = pagination.querySelectorAll("[page]");

    pageButtons.forEach((item) => {
      item.addEventListener("click", () => {
        const value = item.getAttribute("page");
        if (value) {
          url.searchParams.set("page", value);
        } else {
          url.searchParams.delete("page");
        }
        window.location.href = url.href;
      });
    });
  }

  // ==========================================
  // 5. FORM SEARCH (Tìm kiếm dịch vụ)
  // ==========================================
  const formSearch = document.querySelector("#form-search");
  if (formSearch) {
    const searchInp = formSearch.querySelector("#search");
    const url = new URL(window.location.href);
    formSearch.addEventListener("submit", (e) => {
      e.preventDefault();
      const value = searchInp.value;
      if (value) url.searchParams.set("search", value);
      else url.searchParams.delete("search");

      window.location.href = url.href;
    });
  }

  // ==========================================
  // 6. FILTER STATUS (Lọc trạng thái dịch vụ thú cưng)
  // ==========================================
  const filterStatus = document.querySelector("#filter-status");
  if (filterStatus) {
    filterStatus.addEventListener("change", () => {
      const value = filterStatus.value;
      let url = new URL(window.location.href);

      if (value) {
        url.searchParams.set("status", value);
      } else {
        url.searchParams.delete("status");
      }
      url.searchParams.delete("page"); // Reset về trang 1 khi đổi bộ lọc
      window.location.href = url.href;
    });
  }
});

// ==========================================
// 7. Xac nhan xoa dich vu
// ==========================================
// Xử lý xác nhận xóa dịch vụ bằng SweetAlert2
document.addEventListener("DOMContentLoaded", () => {
  const buttonsDelete = document.querySelectorAll("[button-delete]");

  if (buttonsDelete.length > 0) {
    buttonsDelete.forEach((button) => {
      button.addEventListener("click", () => {
        // Tìm thẻ form chứa nút xóa hiện tại
        const formDelete = button.closest("form");

        if (formDelete) {
          const label = button.getAttribute("data-delete-label") || "mục";
          Swal.fire({
            title: `Xóa ${label}?`,
            text: `Bạn có chắc chắn muốn xóa ${label} này không?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Đồng ý",
            cancelButtonText: "Hủy",
          }).then((result) => {
            if (result.isConfirmed) {
              // Gửi form đi khi người dùng nhấn Đồng ý
              formDelete.submit();
            }
          });
        }
      });
    });
  }
});

// Xử lý hiển thị hộp thoại xem thông tin chi tiết dịch vụ
document.addEventListener("DOMContentLoaded", () => {
  const buttonsDetail = document.querySelectorAll("[button-detail]");

  if (buttonsDetail.length > 0) {
    buttonsDetail.forEach((button) => {
      button.addEventListener("click", () => {
        // Lấy dữ liệu từ các thuộc tính data-* trên nút bấm
        const title = button.getAttribute("data-title");
        const price = button.getAttribute("data-price");
        const description = button.getAttribute("data-description");
        const status = button.getAttribute("data-status");
        const thumbnail = button.getAttribute("data-thumbnail");

        // Sử dụng thư viện SweetAlert2 để hiển thị popup chi tiết đẹp mắt
        Swal.fire({
          title: `<span class="text-xl font-bold text-gray-800">${title}</span>`,
          html: `
            <div class="text-left space-y-3 mt-3 px-2">
              <div class="flex justify-center mb-4">
                <img src="${thumbnail}" alt="Service Image" class="w-32 h-32 object-cover rounded-xl border border-gray-200 shadow-sm" />
              </div>
              <div class="bg-gray-50 p-3 rounded-lg space-y-2 border border-gray-100">
                <p class="text-sm"><strong>Giá dịch vụ:</strong> <span class="text-red-600 font-semibold">${price}</span></p>
                <p class="text-sm"><strong>Trạng thái:</strong> <span class="font-medium">${status}</span></p>
                <p class="text-sm"><strong>Mô tả chi tiết:</strong> <span class="text-gray-600">${description}</span></p>
              </div>
            </div>
          `,
          confirmButtonText: "Đóng",
          confirmButtonColor: "#3085d6",
          customClass: {
            popup: "rounded-2xl",
          },
        });
      });
    });
  }
});

// Mở trang chi tiết dịch vụ & phòng lưu trú dạng popup
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-detail-popup]").forEach((link) => {
    link.addEventListener("click", async (e) => {
      e.preventDefault();
      try {
        const res = await fetch(link.href);
        if (!res.ok) throw new Error("Load detail failed");
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, "text/html");
        const sourceCard = doc.querySelector("[data-detail-card]");
        if (!sourceCard) throw new Error("Detail card not found");

        const card = document.importNode(sourceCard, true);
        if (link.hasAttribute("data-hide-action")) {
          card.querySelector("[data-detail-action]")?.remove();
        }

        Object.assign(card.style, {
          width: "100%",
          maxWidth: "880px",
          maxHeight: "90vh",
          overflowY: "auto",
        });

        const overlay = document.createElement("div");
        overlay.style.cssText =
          "position:fixed;inset:0;z-index:9999;background:rgba(45,27,24,0.55);display:flex;align-items:center;justify-content:center;padding:16px;";

        const closePopup = () => {
          overlay.remove();
          document.body.style.overflow = "";
          document.removeEventListener("keydown", onKeyDown);
        };

        const onKeyDown = (ev) => {
          if (ev.key === "Escape") closePopup();
        };

        card
          .querySelector("[data-detail-close]")
          ?.addEventListener("click", (ev) => {
            ev.preventDefault();
            closePopup();
          });

        overlay.addEventListener("click", (ev) => {
          if (ev.target === overlay) closePopup();
        });

        overlay.appendChild(card);
        document.body.appendChild(overlay);
        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", onKeyDown);
      } catch (err) {
        window.location.href = link.href;
      }
    });
  });
});

// Đóng/mở form thêm & cập nhật thú cưng (dùng chung cho Client và Admin)
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-pet-section]").forEach((section) => {
    const formBox = section.querySelector("[data-pet-form-box]");
    const form = section.querySelector("[data-pet-form]");
    if (!formBox || !form) return;

    const heading = section.querySelector("[data-pet-form-heading]");
    const submitLabel = section.querySelector("[data-pet-submit-label]");
    const addBtn = section.querySelector("[data-pet-add]");
    const cancelBtn = section.querySelector("[data-pet-cancel]");

    const fields = {
      name: form.querySelector("[name='name']"),
      species: form.querySelector("[name='species']"),
      breed: form.querySelector("[name='breed']"),
      weight: form.querySelector("[name='weight']"),
      age: form.querySelector("[name='age']"),
      note: form.querySelector("[name='note']"),
    };

    const showForm = () => {
      formBox.style.display = "block";
      formBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };

    addBtn?.addEventListener("click", () => {
      form.action = section.dataset.addUrl || "";
      if (heading) heading.textContent = "Thêm thú cưng mới";
      if (submitLabel) submitLabel.textContent = "Thêm mới";
      form.reset();
      showForm();
    });

    section.querySelectorAll("[data-pet-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const template = section.dataset.editTemplate || "";
        form.action = template.replace(":id", btn.dataset.id || "");
        if (heading) heading.textContent = "Cập nhật thông tin thú cưng";
        if (submitLabel) submitLabel.textContent = "Cập nhật";

        if (fields.name) fields.name.value = btn.dataset.name || "";
        if (fields.breed) fields.breed.value = btn.dataset.breed || "";
        if (fields.weight) fields.weight.value = btn.dataset.weight || "";
        if (fields.age) fields.age.value = btn.dataset.age || "";
        if (fields.note) fields.note.value = btn.dataset.note || "";
        if (fields.species) {
          const sp = btn.dataset.species || "Khác";
          const hasOption = Array.from(fields.species.options).some(
            (opt) => opt.value === sp,
          );
          fields.species.value = hasOption ? sp : "Khác";
        }

        showForm();
      });
    });

    cancelBtn?.addEventListener("click", () => {
      formBox.style.display = "none";
      form.reset();
    });
  });
});
