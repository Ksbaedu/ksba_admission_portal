// Admission form handling, live preview, and PDF generation
// Requires: html2canvas and jsPDF loaded globally before this script

(function () {
  const form = document.getElementById("admissionForm");
  if (!form) return;

  const fullNameInput = document.getElementById("fullName");
  const guardianNameInput = document.getElementById("guardianName");
  const dobInput = document.getElementById("dob");
  const phoneInput = document.getElementById("phone");
  const emailInput = document.getElementById("email");
  const courseInput = document.getElementById("course");
  const admissionDateInput = document.getElementById("admissionDate");
  const addressInput = document.getElementById("address");
  const amountInput = document.getElementById("amount");

  const pvName = document.getElementById("pv-name");
  const pvGuardianName = document.getElementById("pv-guardianName");
  const pvDob = document.getElementById("pv-dob");
  const pvPhone = document.getElementById("pv-phone");
  const pvEmail = document.getElementById("pv-email");
  const pvCourse = document.getElementById("pv-course");
  const pvAdmissionDate = document.getElementById("pv-admissionDate");
  const pvAddress = document.getElementById("pv-address");
  const pvAmount = document.getElementById("pv-amount");

  const errorFullName = document.getElementById("error-fullName");
  const errorPhone = document.getElementById("error-phone");
  const errorCourse = document.getElementById("error-course");

  const generateBtn = document.getElementById("generateBtn");
  const resetFormBtn = document.getElementById("resetFormBtn");

  const downloadPdfBtn = document.getElementById("downloadPdfBtn");
  const printPdfBtn = document.getElementById("printPdfBtn");
  const whatsappBtn = document.getElementById("whatsappBtn");
  const downloadExcelBtn = document.getElementById("downloadExcelBtn");
  const whatsappUrlInput = document.getElementById("whatsappUrl");

  const statusText = document.getElementById("statusText");

  const slipPreview = document.getElementById("slipPreview");
  const messageBody = document.getElementById("messageBody");

  let pdfBlob = null;
  let pdfBlobUrl = null;
  let records = [];
  const STORAGE_KEY = "ksbaAdmissionsRecordsV1";

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      records = JSON.parse(saved) || [];
      if (downloadExcelBtn) {
        downloadExcelBtn.disabled = records.length === 0;
      }
    }
  } catch (e) {
    console.error("Failed to load saved admissions from storage:", e);
  }

  function formatDate(isoStr) {
    if (!isoStr) return "—";
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function sanitize(text) {
    if (!text) return "";
    return text;
  }

  function updatePreview() {
    const name = sanitize(fullNameInput.value.trim());
    const guardian = sanitize(guardianNameInput.value.trim());
    const dob = formatDate(dobInput.value);

    const phone = sanitize(phoneInput.value.trim());
    const email = sanitize(emailInput.value.trim());
    const course =
      courseInput.value === ""
        ? ""
        : courseInput.options[courseInput.selectedIndex].text;
    const admissionDate = formatDate(admissionDateInput.value);
    const address = sanitize(addressInput.value.trim());
    const amount = sanitize(amountInput?.value.trim());

    pvName.textContent = name || "—";
    pvGuardianName.textContent = guardian || "—";

    pvDob.textContent = dob || "—";
    pvPhone.textContent = phone || "—";
    pvEmail.textContent = email || "—";
    pvCourse.textContent = course || "—";
    pvAdmissionDate.textContent = admissionDate || "—";
    pvAmount.textContent = amount ? `₹${amount}` : "—";
    pvAddress.textContent = address || "—";

    const msgName = name || "{Name}";

    const msgCourse = course || "{Course}";
    const msgAdmissionDate = admissionDate !== "—" ? admissionDate : "{AdmissionDate}";
    const msgPhone = phone || "{Phone}";

    const msgAmount = amount ? `₹${amount}` : "{Amount}";
    const msg = [
      `Hello ${msgName},`,
      "",
      `Your admission form for "${msgCourse}" has been approved.`,
      "Please keep this admission slip (attached PDF) for your record.",
      "",
      `Admission Date: ${msgAdmissionDate}`,
      `Contact: ${msgPhone}`,
      `Admission Amount: ${msgAmount}`,
      "",
      "Thank you.",
      "Admission Office",
    ].join("\n");

    messageBody.textContent = msg;
  }

  function clearErrors() {
    errorFullName.textContent = "";
    errorPhone.textContent = "";
    errorCourse.textContent = "";
  }

  function invalidate(button, msg) {
    statusText.textContent = msg;
    button.disabled = false;
  }

  function validateForm() {
    clearErrors();
    let valid = true;

    const name = fullNameInput.value.trim();
    const phone = phoneInput.value.trim();
    const course = courseInput.value.trim();

    if (!name) {
      errorFullName.textContent = "Full Name is required.";
      valid = false;
    }

    if (!phone) {
      errorPhone.textContent = "Phone number is required.";
      valid = false;
    } else {
      const phoneDigits = phone.replace(/[^0-9]/g, "");
      if (phoneDigits.length < 7) {
        errorPhone.textContent = "Please enter a valid phone number.";
        valid = false;
      }
    }

    if (!course) {
      errorCourse.textContent = "Please select a Course / Class.";
      valid = false;
    }

    return valid;
  }

  async function generatePdf() {
    if (!window.html2canvas) {
      console.error("html2canvas is not available on window");
      statusText.textContent = "html2canvas failed to load. Check script include.";
      return;
    }

    if (!window.jspdf && !window.jsPDF && !(window.jspdf && window.jspdf.jsPDF)) {
      console.error("jsPDF is not available on window");
      statusText.textContent = "jsPDF failed to load. Check script include.";
      return;
    }

    if (!validateForm()) {
      statusText.textContent = "Fix validation errors before generating PDF.";
      return;
    }

    generateBtn.disabled = true;
    downloadPdfBtn.disabled = true;
    printPdfBtn.disabled = true;
    statusText.textContent = "Generating PDF...";

    if (pdfBlobUrl) {
      URL.revokeObjectURL(pdfBlobUrl);
      pdfBlobUrl = null;
    }

    try {
      const scale = window.devicePixelRatio || 2;

      const canvas = await window.html2canvas(slipPreview, {
        scale: Math.max(scale, 2),
        useCORS: true,
        backgroundColor: "#ffffff",
      });

      const imgData = canvas.toDataURL("image/png");

      let jsPDFConstructor = null;
      if (window.jspdf && window.jspdf.jsPDF) {
        jsPDFConstructor = window.jspdf.jsPDF;
      } else if (window.jsPDF) {
        jsPDFConstructor = window.jsPDF;
      }

      const pdf = new jsPDFConstructor({
        orientation: "portrait",
        unit: "pt",
        format: "a4",
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 36;
      const availableWidth = pageWidth - margin * 2;

      const imgWidth = availableWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      let y = margin;

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(18);
      pdf.text("Admission Slip", pageWidth / 2, y, { align: "center" });

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      y += 16;
      pdf.text("KSBA Admission Portal", pageWidth / 2, y, { align: "center" });

      y += 18;

      pdf.addImage(imgData, "PNG", margin, y, imgWidth, imgHeight, undefined, "FAST");

      pdfBlob = pdf.output("blob");
      pdfBlobUrl = URL.createObjectURL(pdfBlob);

      const name = fullNameInput.value.trim() || "admission";
      const guardianName = guardianNameInput.value.trim();
      const course =
        courseInput.value === ""
          ? ""
          : courseInput.options[courseInput.selectedIndex].text;

      const safeName = name.replace(/[^\w\-]+/g, "_").toLowerCase();
      const safeCourse = course.replace(/[^\w\-]+/g, "_").toLowerCase();
      const fileNameBase = safeName || "admission_slip";
      const fileName = safeCourse
        ? `${fileNameBase}_${safeCourse}_ksba_admission_slip.pdf`
        : `${fileNameBase}_ksba_admission_slip.pdf`;

      const record = {
        fullName: name,
        guardianName: guardianName,
        dob: dobInput.value,
        phone: phoneInput.value.trim(),
        email: emailInput.value.trim(),
        course: course,
        admissionDate: admissionDateInput.value,
        address: addressInput.value.trim(),
        amount: amountInput?.value.trim() || "",
        createdAt: new Date().toISOString(),
      };
      records.push(record);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      } catch (e) {
        console.error("Failed to persist admissions to storage:", e);
      }
      if (downloadExcelBtn) {
        downloadExcelBtn.disabled = records.length === 0;
      }

      downloadPdfBtn.onclick = function () {
        const a = document.createElement("a");
        a.href = pdfBlobUrl;
        a.download = fileName;
        a.click();
      };

      printPdfBtn.onclick = function () {
        const win = window.open(pdfBlobUrl);
        if (!win) return;
        win.onload = function () {
          win.focus();
          win.print();
        };
      };

      downloadPdfBtn.disabled = false;
      printPdfBtn.disabled = false;
      statusText.textContent = "PDF ready. You can download or print the admission slip.";
    } catch (err) {
      console.error("PDF generation failed:", err);
      invalidate(generateBtn, "Failed to generate PDF. Please try again.");
    } finally {
      generateBtn.disabled = false;
    }
  }

  function resetForm() {
    form.reset();
    clearErrors();
    updatePreview();
    statusText.textContent = "Ready to generate PDF";

    downloadPdfBtn.disabled = true;
    printPdfBtn.disabled = true;
    pdfBlob = null;
    if (pdfBlobUrl) {
      URL.revokeObjectURL(pdfBlobUrl);
      pdfBlobUrl = null;
    }
  }

  function toCsvValue(value) {
    if (value === null || value === undefined) return "\"\"";
    const str = String(value).replace(/"/g, '""');
    return `"${str}"`;
  }

  function downloadExcel() {
    if (!records.length) {
      statusText.textContent = "No records to download yet.";
      return;
    }

    const header = [
      "Full Name",
      "Guardian Name",
      "Date of Birth",
      "Phone",
      "Email",
      "Course",
      "Admission Date",
      "Address",
      "Admission Amount",
      "Created At",
    ];

    const rows = records.map((r) =>
      [
        r.fullName,
        r.guardianName,
        r.dob,
        r.phone,
        r.email,
        r.course,
        r.admissionDate,
        r.address,
        r.amount,
        r.createdAt,
      ]
        .map(toCsvValue)
        .join(",")
    );

    const csv = [header.map(toCsvValue).join(","), ...rows].join("\r\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "admissions_ksba.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function openWhatsApp() {
    const phoneRaw = phoneInput.value.trim();
    const digits = phoneRaw.replace(/[^0-9]/g, "");
    if (!digits) {
      statusText.textContent = "Enter a valid phone number to use WhatsApp.";
      phoneInput.focus();
      return;
    }

    const messageText = messageBody.textContent || "";
    if (!messageText) {
      statusText.textContent = "Message is empty. Please fill the form first.";
      return;
    }

    const waUrl = `https://web.whatsapp.com/send?phone=${encodeURIComponent(
      digits
    )}&text=${encodeURIComponent(messageText)}`;

    if (whatsappUrlInput) {
      whatsappUrlInput.value = waUrl;
    }

    window.open(waUrl, "_blank");
  }

  [
    fullNameInput,
    guardianNameInput,
    dobInput,
    phoneInput,
    emailInput,
    courseInput,
    admissionDateInput,
    addressInput,
    amountInput,
  ].forEach((el) => {
    el.addEventListener("input", updatePreview);
    el.addEventListener("change", updatePreview);
  });

  generateBtn.addEventListener("click", generatePdf);
  resetFormBtn.addEventListener("click", resetForm);
  whatsappBtn.addEventListener("click", openWhatsApp);
  if (downloadExcelBtn) {
    downloadExcelBtn.addEventListener("click", downloadExcel);
  }

  updatePreview();
})();