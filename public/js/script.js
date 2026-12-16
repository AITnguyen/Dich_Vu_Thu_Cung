// Xử lý tương tác giao diện chung cho Client và Admin

document.querySelectorAll("[show-alert]").forEach((alert) => {
  const duration = parseInt(alert.getAttribute("data-time"), 10) || 3000;
  setTimeout(() => {
    alert.classList.add("hidden");
    alert.style.display = "none";
  }, duration);
});

const previewInput = document.querySelector("[preview-image]");
if (previewInput) {
  const previewImg = document.querySelector("[preview]");
  previewInput.addEventListener("change", () => {
    const [file] = previewInput.files;
    if (file && previewImg) {
      previewImg.classList.remove("hidden");
      previewImg.src = URL.createObjectURL(file);
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const pagination = document.querySelector("[pagination]");
  if (pagination) {
    const url = new URL(window.location.href);
    pagination.querySelectorAll("[page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const page = btn.getAttribute("page");
        if (page) url.searchParams.set("page", page);
        else url.searchParams.delete("page");
        window.location.href = url.href;
      });
    });
  }

  const filterStatus = document.querySelector("#filter-status");
  if (filterStatus) {
    filterStatus.addEventListener("change", () => {
      const url = new URL(window.location.href);
      if (filterStatus.value) url.searchParams.set("status", filterStatus.value);
      else url.searchParams.delete("status");
      url.searchParams.delete("page");
      window.location.href = url.href;
    });
  }

  document.querySelectorAll("[button-delete]").forEach((button) => {
    button.addEventListener("click", () => {
      const formDelete = button.closest("form");
      if (!formDelete) return;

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
        if (result.isConfirmed) formDelete.submit();
      });
    });
  });

  document.querySelectorAll("[button-confirm]").forEach((button) => {
    button.addEventListener("click", () => {
      const formTarget = button.closest("form");
      if (!formTarget) return;

      const title = button.getAttribute("data-confirm-title") || "Xác nhận?";
      const text =
        button.getAttribute("data-confirm-text") ||
        "Bạn có chắc chắn muốn thực hiện thao tác này không?";
      Swal.fire({
        title,
        text,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        confirmButtonText: "Đồng ý",
        cancelButtonText: "Hủy",
      }).then((result) => {
        if (result.isConfirmed) formTarget.submit();
      });
    });
  });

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

        card.querySelector("[data-detail-close]")?.addEventListener("click", (ev) => {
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
      } catch {
        if (!navigator.onLine && typeof Swal !== "undefined") {
          Swal.fire({
            title: "Mất kết nối mạng",
            text: "Không thể tải thông tin chi tiết. Vui lòng kiểm tra kết nối mạng và thử lại.",
            icon: "error",
            confirmButtonText: "Đóng",
          });
          return;
        }
        window.location.href = link.href;
      }
    });
  });

  document.querySelectorAll("[data-pet-section]").forEach((section) => {
    const formBox = section.querySelector("[data-pet-form-box]");
    const form = section.querySelector("[data-pet-form]");
    if (!formBox || !form) return;

    const heading = section.querySelector("[data-pet-form-heading]");
    const submitLabel = section.querySelector("[data-pet-submit-label]");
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

    section.querySelector("[data-pet-add]")?.addEventListener("click", () => {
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

    section.querySelector("[data-pet-cancel]")?.addEventListener("click", () => {
      formBox.style.display = "none";
      form.reset();
    });
  });

  // Chống bấm gửi nhiều lần cho các form POST
  document.querySelectorAll("form").forEach((form) => {
    const method = (form.getAttribute("method") || "GET").toUpperCase();
    if (method !== "POST" || form.hasAttribute("data-no-lock")) return;

    form.addEventListener("submit", (e) => {
      if (e.defaultPrevented) return;
      if (form.dataset.submitted === "true") {
        e.preventDefault();
        return;
      }
      form.dataset.submitted = "true";

      const submitBtn =
        e.submitter ||
        form.querySelector('button[type="submit"], button:not([type])');
      if (submitBtn && submitBtn.tagName === "BUTTON") {
        submitBtn.disabled = true;
        submitBtn.style.opacity = "0.7";
        submitBtn.style.cursor = "not-allowed";
        if (submitBtn.textContent.trim()) {
          submitBtn.textContent = "Đang xử lý...";
        }
      }
    });
  });

  const menuBtn = document.getElementById("admin-menu-toggle");
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");
  if (menuBtn && sidebar && backdrop) {
    const closeSidebar = () => {
      sidebar.classList.remove("is-open");
      backdrop.classList.remove("is-open");
    };
    menuBtn.addEventListener("click", () => {
      sidebar.classList.toggle("is-open");
      backdrop.classList.toggle("is-open");
    });
    backdrop.addEventListener("click", closeSidebar);
  }
});
