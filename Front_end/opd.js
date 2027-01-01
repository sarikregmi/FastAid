/* ==========================================================================
   FastAid OPD Booking Portal — opd.js
   Pure vanilla JavaScript: date-only OPD booking, Nepali Rs. fees,
   Emergency Priority mode (no doctor selection required), localStorage
   persistence, and commented Flask integration hooks.
   ========================================================================== */

(function () {
  "use strict";

  var STORAGE_KEY = "fastaid_opd_bookings_v1";
  var EMERGENCY_TRIAGE_FEE = "Rs. 1,000";

  var DEPARTMENTS = [
    "General Medicine",
    "Cardiology",
    "Orthopedics",
    "Pediatrics",
    "Dermatology",
    "ENT & Head/Neck"
  ];

  var HOSPITALS = [
    "City General Hospital",
    "Central Public Clinic",
    "Riverview Medical Center"
  ];

  var DOCTORS = [
    {
      id: "doc-101",
      name: "Dr. Sarah Ahmed",
      department: "General Medicine",
      hospital: "City General Hospital",
      room: "Wing A · Room 104",
      hours: "09:00 AM – 05:00 PM",
      fee: "Rs. 500",
      experience: "12 yrs"
    },
    {
      id: "doc-102",
      name: "Dr. Daniel Okafor",
      department: "Cardiology",
      hospital: "City General Hospital",
      room: "Wing B · Room 212",
      hours: "09:00 AM – 03:30 PM",
      fee: "Rs. 1,000",
      experience: "15 yrs"
    },
    {
      id: "doc-103",
      name: "Dr. Priya Nair",
      department: "Pediatrics",
      hospital: "Central Public Clinic",
      room: "Block C · Room 108",
      hours: "09:00 AM – 05:30 PM",
      fee: "Rs. 600",
      experience: "9 yrs"
    },
    {
      id: "doc-104",
      name: "Dr. Marcus Chen",
      department: "Orthopedics",
      hospital: "Riverview Medical Center",
      room: "East Wing · Room 302",
      hours: "10:00 AM – 05:00 PM",
      fee: "Rs. 800",
      experience: "14 yrs"
    },
    {
      id: "doc-105",
      name: "Dr. Claire Bennett",
      department: "Dermatology",
      hospital: "Central Public Clinic",
      room: "Block A · Room 205",
      hours: "09:00 AM – 03:30 PM",
      fee: "Rs. 700",
      experience: "8 yrs"
    },
    {
      id: "doc-106",
      name: "Dr. Omar Hassan",
      department: "ENT & Head/Neck",
      hospital: "Riverview Medical Center",
      room: "North Wing · Room 118",
      hours: "01:00 PM – 06:00 PM",
      fee: "Rs. 650",
      experience: "11 yrs"
    }
  ];

  /*
    TODO (Flask Backend Integration): Fetch doctors dynamically from Flask
    fetch("/api/opd/doctors")
      .then(function (res) { return res.json(); })
      .then(function (data) { DOCTORS = data; renderDoctors(); renderSummary(); });
  */

  function getTodayIso() {
    var now = new Date();
    var y = now.getFullYear();
    var m = String(now.getMonth() + 1).padStart(2, "0");
    var d = String(now.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function formatDate(iso) {
    if (!iso) return "";
    var parts = iso.split("-").map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return iso;
    var dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
    return dateObj.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function readBookings() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      return [];
    }
  }

  function saveBookings() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.bookings));
    } catch (err) {
      // Ignore storage errors
    }
  }

  var state = {
    priority: "normal",
    searchQuery: "",
    departmentFilter: "",
    hospitalFilter: "",
    selectedDoctorId: DOCTORS[0].id,
    emergencyHospital: HOSPITALS[0],
    appointmentDate: getTodayIso(),
    visitType: "new",
    reschedulingTokenId: null,
    activeBooking: null,
    bookings: readBookings()
  };

  var priorityNormalBtn = document.getElementById("priorityNormalBtn");
  var priorityEmergencyBtn = document.getElementById("priorityEmergencyBtn");
  var doctorFinderSection = document.getElementById("doctorFinderSection");
  var emergencyHospitalSection = document.getElementById("emergencyHospitalSection");
  var doctorSearch = document.getElementById("doctorSearch");
  var departmentFilter = document.getElementById("departmentFilter");
  var hospitalFilter = document.getElementById("hospitalFilter");
  var clearFiltersBtn = document.getElementById("clearFiltersBtn");
  var doctorList = document.getElementById("doctorList");
  var emergencyHospitalList = document.getElementById("emergencyHospitalList");
  var appointmentDateInput = document.getElementById("appointmentDate");
  var visitTypeGroup = document.getElementById("visitTypeGroup");
  var submitBookingBtn = document.getElementById("submitBookingBtn");
  var submitHint = document.getElementById("submitHint");
  var dateAndVisitRow = document.getElementById("dateAndVisitRow");
  var detailsHeading = document.getElementById("detailsHeading");
  var detailsSubtitle = document.getElementById("detailsSubtitle");
  var symptomsLabel = document.getElementById("symptomsLabel");
  var patientSymptoms = document.getElementById("patientSymptoms");
  var opdForm = document.getElementById("opdForm");
  var bookingWorkspace = document.getElementById("bookingWorkspace");
  var slipView = document.getElementById("slipView");
  var updateBanner = document.getElementById("updateBanner");
  var updateTokenLabel = document.getElementById("updateTokenLabel");
  var cancelConfirmBox = document.getElementById("cancelConfirmBox");

  appointmentDateInput.min = getTodayIso();
  appointmentDateInput.value = state.appointmentDate;

  DEPARTMENTS.forEach(function (dept) {
    var opt = document.createElement("option");
    opt.value = dept;
    opt.textContent = dept;
    departmentFilter.appendChild(opt);
  });

  HOSPITALS.forEach(function (hosp) {
    var opt = document.createElement("option");
    opt.value = hosp;
    opt.textContent = hosp;
    hospitalFilter.appendChild(opt);
  });

  function clearError(field) {
    var err = document.getElementById("error-" + field);
    if (err) err.textContent = "";
    var input = document.getElementById(field);
    if (input) input.classList.remove("has-error");
  }

  function setError(field, message) {
    var err = document.getElementById("error-" + field);
    if (err) err.textContent = message;
    var input = document.getElementById(field);
    if (input) input.classList.add("has-error");
  }

  function clearAllErrors() {
    ["doctor", "hospital", "appointmentDate", "patientName", "patientAge", "patientGender", "patientPhone", "patientEmail", "patientSymptoms"].forEach(clearError);
  }

  function getSelectedDoctor() {
    return DOCTORS.find(function (d) { return d.id === state.selectedDoctorId; }) || null;
  }

  function applyPriorityUi() {
    var isEmergency = state.priority === "emergency";
    document.body.classList.toggle("is-emergency-mode", isEmergency);
    priorityNormalBtn.classList.toggle("is-active", !isEmergency);
    priorityNormalBtn.setAttribute("aria-checked", String(!isEmergency));
    priorityEmergencyBtn.classList.toggle("is-active", isEmergency);
    priorityEmergencyBtn.setAttribute("aria-checked", String(isEmergency));

    doctorFinderSection.hidden = isEmergency;
    emergencyHospitalSection.hidden = !isEmergency;
    dateAndVisitRow.hidden = isEmergency;
    visitTypeGroup.hidden = isEmergency;

    detailsHeading.textContent = isEmergency ? "3. Patient details" : "3. Date & patient details";
    detailsSubtitle.textContent = isEmergency
      ? "Enter patient information so the triage desk can prioritize care immediately."
      : "Select your preferred visit date and enter patient details.";
    symptomsLabel.textContent = isEmergency ? "Emergency condition / symptoms" : "Reason for visit";
    patientSymptoms.placeholder = isEmergency
      ? "Briefly describe the urgent condition (e.g. chest pain, severe injury, high fever)"
      : "Briefly describe symptoms or check-up reason";

    submitBookingBtn.classList.toggle("is-emergency", isEmergency);
    submitBookingBtn.textContent = state.reschedulingTokenId
      ? "Save Updated Booking"
      : isEmergency
        ? "Confirm Emergency Priority"
        : "Confirm OPD Booking";
    submitHint.textContent = isEmergency
      ? "Immediate priority pass — no doctor selection required."
      : "Generates your digital OPD token slip immediately.";
  }

  function renderDoctors() {
    var q = state.searchQuery.trim().toLowerCase();
    var filtered = DOCTORS.filter(function (doc) {
      if (state.departmentFilter && doc.department !== state.departmentFilter) return false;
      if (state.hospitalFilter && doc.hospital !== state.hospitalFilter) return false;
      if (q && doc.name.toLowerCase().indexOf(q) === -1 && doc.department.toLowerCase().indexOf(q) === -1 && doc.hospital.toLowerCase().indexOf(q) === -1) {
        return false;
      }
      return true;
    });

    clearFiltersBtn.hidden = !(state.searchQuery || state.departmentFilter || state.hospitalFilter);

    if (filtered.length === 0) {
      doctorList.innerHTML = '<div class="empty-state">No doctors match these filters. Clear filters to view all doctors.</div>';
      return;
    }

    doctorList.innerHTML = filtered.map(function (doc) {
      var active = doc.id === state.selectedDoctorId ? " is-active" : "";
      return (
        '<button type="button" class="choice-card' + active + '" data-doctor-id="' + doc.id + '" aria-checked="' + (doc.id === state.selectedDoctorId) + '">' +
        "<div>" +
        '<p class="choice-name">' + escapeHtml(doc.name) + "</p>" +
        '<p class="choice-meta">' + escapeHtml(doc.department) + " · " + escapeHtml(doc.hospital) + " · " + escapeHtml(doc.experience) + "</p>" +
        '<p class="choice-meta">' + escapeHtml(doc.room) + " · " + escapeHtml(doc.hours) + "</p>" +
        "</div>" +
        '<span class="choice-fee">' + escapeHtml(doc.fee) + "</span>" +
        "</button>"
      );
    }).join("");
  }

  function renderEmergencyHospitals() {
    emergencyHospitalList.innerHTML = HOSPITALS.map(function (hosp) {
      var active = hosp === state.emergencyHospital ? " is-active" : "";
      return (
        '<button type="button" class="choice-card is-emergency' + active + '" data-emergency-hospital="' + escapeHtml(hosp) + '" aria-checked="' + (hosp === state.emergencyHospital) + '">' +
        "<div>" +
        '<p class="choice-name">' + escapeHtml(hosp) + "</p>" +
        '<p class="choice-meta">Emergency / Priority Triage Desk · Doctor assigned on arrival</p>' +
        "</div>" +
        '<span class="choice-fee">' + EMERGENCY_TRIAGE_FEE + "</span>" +
        "</button>"
      );
    }).join("");
  }

  function renderSummary() {
    var isEmergency = state.priority === "emergency";
    var doc = getSelectedDoctor();
    var rows = [
      ["Priority", isEmergency ? "Emergency Priority" : "Standard OPD", isEmergency ? "is-emergency" : "is-normal"],
      ["Hospital", isEmergency ? state.emergencyHospital : (doc ? doc.hospital : "—"), ""],
      ["Doctor", isEmergency ? "Assigned by triage" : (doc ? doc.name : "Not selected"), ""]
    ];
    if (!isEmergency && doc) {
      rows.push(["Department", doc.department, ""]);
    }
    if (!isEmergency) {
      rows.push(["Date", formatDate(state.appointmentDate) || "—", ""]);
    }
    rows.push(["Fee", isEmergency ? EMERGENCY_TRIAGE_FEE : (doc ? doc.fee : "—"), "mono"]);

    document.getElementById("summaryList").innerHTML = rows.map(function (row) {
      return '<div class="summary-row"><dt>' + escapeHtml(row[0]) + '</dt><dd class="' + row[2] + '">' + escapeHtml(row[1]) + "</dd></div>";
    }).join("");
  }

  function renderRecentLists() {
    var markup = state.bookings.slice(0, 5).map(function (b) {
      var isEmg = b.priority === "emergency";
      var statusCls = b.status === "cancelled" ? " is-cancelled" : (isEmg ? " is-emergency" : "");
      var statusText = b.status === "cancelled" ? "Cancelled" : (isEmg ? "Priority" : "Confirmed");
      return (
        '<button type="button" class="recent-item" data-open-token="' + escapeHtml(b.tokenId) + '">' +
        "<div>" +
        '<span class="recent-title">' + escapeHtml(b.patientName) + " · " + escapeHtml(b.tokenId) + "</span>" +
        '<span class="recent-meta">' + escapeHtml(isEmg ? "Emergency Priority" : b.doctorName) + " · " + escapeHtml(b.hospital) + " · " + escapeHtml(b.fee) + "</span>" +
        "</div>" +
        '<span class="recent-status' + statusCls + '">' + statusText + "</span>" +
        "</button>"
      );
    }).join("");

    document.getElementById("recentAsideList").innerHTML = markup;
    document.getElementById("recentSlipList").innerHTML = markup;
    document.getElementById("recentAsideSection").hidden = state.bookings.length === 0;
    document.getElementById("recentSlipSection").hidden = state.bookings.length === 0;
  }

  function renderSlip(booking) {
    state.activeBooking = booking;
    bookingWorkspace.hidden = true;
    slipView.hidden = false;
    cancelConfirmBox.hidden = true;

    var isEmg = booking.priority === "emergency";
    document.getElementById("slipBrand").textContent = isEmg
      ? "FastAid · Emergency Priority Slip"
      : "FastAid · OPD Token Slip";

    var statusEl = document.getElementById("slipStatus");
    statusEl.className = "slip-status";
    if (booking.status === "cancelled") {
      statusEl.textContent = "Booking Cancelled";
      statusEl.classList.add("is-cancelled");
    } else if (booking.status === "rescheduled") {
      statusEl.textContent = "Updated Booking";
      if (isEmg) statusEl.classList.add("is-emergency");
    } else if (isEmg) {
      statusEl.textContent = "Priority Triage Registered";
      statusEl.classList.add("is-emergency");
    } else {
      statusEl.textContent = "Booking Confirmed";
    }

    document.getElementById("slipTokenId").textContent = booking.tokenId;
    var queueEl = document.getElementById("slipQueue");
    queueEl.textContent = isEmg ? "Emergency · Priority" : "#" + String(booking.queueNumber || 1).padStart(2, "0");
    queueEl.className = "metric-value" + (isEmg ? " is-emergency" : " mono");

    document.getElementById("slipDateLabel").textContent = isEmg ? "Arrival" : "Visit Date";
    document.getElementById("slipDate").textContent = isEmg ? "Immediate Triage" : formatDate(booking.appointmentDate);
    document.getElementById("slipFee").textContent = booking.fee;

    var details = [
      ["Hospital", booking.hospital, false],
      ["Desk / Room", booking.room, false],
      ["Doctor", booking.doctorName, false],
      ["Department", booking.department, false],
      ["Patient", booking.patientName + " (" + booking.age + ", " + booking.gender + ")", false],
      ["Phone", booking.phone, false]
    ];
    if (!isEmg) {
      details.push(["Visit Type", booking.visitType === "follow_up" ? "Follow-Up Visit" : "New Visit", false]);
    }
    if (booking.email) {
      details.push(["Email", booking.email, false]);
    }
    details.push([isEmg ? "Emergency Condition / Notes" : "Reason for Visit", booking.symptoms, true]);

    document.getElementById("slipDetails").innerHTML = details.map(function (row) {
      return '<div class="slip-detail' + (row[2] ? " full" : "") + '"><dt>' + escapeHtml(row[0]) + "</dt><dd>" + escapeHtml(row[1]) + "</dd></div>";
    }).join("");

    document.getElementById("slipNote").textContent = isEmg
      ? "Show this priority slip at the hospital Emergency / Priority Desk. The triage nurse will assign the on-duty doctor immediately upon arrival."
      : "Show this token ID at the hospital OPD counter on your scheduled date to complete check-in.";

    document.getElementById("rescheduleBtn").hidden = booking.status === "cancelled";
    document.getElementById("cancelBookingBtn").hidden = booking.status === "cancelled";
    renderRecentLists();
  }

  function showForm() {
    slipView.hidden = true;
    bookingWorkspace.hidden = false;
    cancelConfirmBox.hidden = true;
    updateBanner.hidden = !state.reschedulingTokenId;
    if (state.reschedulingTokenId) {
      updateTokenLabel.textContent = state.reschedulingTokenId;
    }
    applyPriorityUi();
    renderRecentLists();
  }

  priorityNormalBtn.addEventListener("click", function () {
    state.priority = "normal";
    clearAllErrors();
    applyPriorityUi();
    renderSummary();
  });

  priorityEmergencyBtn.addEventListener("click", function () {
    state.priority = "emergency";
    state.appointmentDate = getTodayIso();
    appointmentDateInput.value = state.appointmentDate;
    clearAllErrors();
    applyPriorityUi();
    renderSummary();
  });

  doctorSearch.addEventListener("input", function () {
    state.searchQuery = doctorSearch.value;
    renderDoctors();
  });

  departmentFilter.addEventListener("change", function () {
    state.departmentFilter = departmentFilter.value;
    renderDoctors();
  });

  hospitalFilter.addEventListener("change", function () {
    state.hospitalFilter = hospitalFilter.value;
    renderDoctors();
  });

  clearFiltersBtn.addEventListener("click", function () {
    state.searchQuery = "";
    state.departmentFilter = "";
    state.hospitalFilter = "";
    doctorSearch.value = "";
    departmentFilter.value = "";
    hospitalFilter.value = "";
    renderDoctors();
  });

  doctorList.addEventListener("click", function (event) {
    var card = event.target.closest("[data-doctor-id]");
    if (!card) return;
    state.selectedDoctorId = card.getAttribute("data-doctor-id");
    clearError("doctor");
    renderDoctors();
    renderSummary();
  });

  emergencyHospitalList.addEventListener("click", function (event) {
    var card = event.target.closest("[data-emergency-hospital]");
    if (!card) return;
    state.emergencyHospital = card.getAttribute("data-emergency-hospital");
    clearError("hospital");
    renderEmergencyHospitals();
    renderSummary();
  });

  appointmentDateInput.addEventListener("change", function () {
    state.appointmentDate = appointmentDateInput.value;
    clearError("appointmentDate");
    renderSummary();
  });

  visitTypeGroup.addEventListener("click", function (event) {
    var btn = event.target.closest("[data-visit-type]");
    if (!btn) return;
    state.visitType = btn.getAttribute("data-visit-type");
    Array.prototype.forEach.call(visitTypeGroup.querySelectorAll(".segmented-btn"), function (item) {
      var active = item.getAttribute("data-visit-type") === state.visitType;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-checked", String(active));
    });
  });

  ["patientName", "patientAge", "patientGender", "patientPhone", "patientEmail", "patientSymptoms"].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", function () { clearError(id); });
      el.addEventListener("change", function () { clearError(id); });
    }
  });

  document.addEventListener("click", function (event) {
    var btn = event.target.closest("[data-open-token]");
    if (!btn) return;
    var tokenId = btn.getAttribute("data-open-token");
    var found = state.bookings.find(function (b) { return b.tokenId === tokenId; });
    if (found) {
      renderSlip(found);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  opdForm.addEventListener("submit", function (event) {
    event.preventDefault();
    var isEmergency = state.priority === "emergency";
    var doc = getSelectedDoctor();
    var valid = true;

    var patientName = document.getElementById("patientName").value.trim();
    var patientAge = document.getElementById("patientAge").value.trim();
    var patientGender = document.getElementById("patientGender").value;
    var patientPhone = document.getElementById("patientPhone").value.trim();
    var patientEmail = document.getElementById("patientEmail").value.trim();
    var symptoms = document.getElementById("patientSymptoms").value.trim();

    if (!isEmergency && !doc) { setError("doctor", "Please select a doctor from the list."); valid = false; }
    if (isEmergency && !state.emergencyHospital) { setError("hospital", "Please select a hospital."); valid = false; }
    if (!isEmergency && !state.appointmentDate) { setError("appointmentDate", "Please select a date."); valid = false; }
    if (patientName.length < 2) { setError("patientName", "Enter the patient full name."); valid = false; }
    var numericAge = Number(patientAge);
    if (!patientAge || isNaN(numericAge) || numericAge < 0 || numericAge > 120) { setError("patientAge", "Enter a valid age."); valid = false; }
    if (!patientGender) { setError("patientGender", "Select gender."); valid = false; }
    if (patientPhone.replace(/\D/g, "").length < 8) { setError("patientPhone", "Enter a valid phone number."); valid = false; }
    if (patientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patientEmail)) { setError("patientEmail", "Enter a valid email address."); valid = false; }
    if (symptoms.length < 5) {
      setError("patientSymptoms", isEmergency ? "Briefly describe the emergency condition." : "Briefly describe the reason for visit.");
      valid = false;
    }

    if (!valid) return;

    var existing = state.reschedulingTokenId
      ? state.bookings.find(function (b) { return b.tokenId === state.reschedulingTokenId; })
      : null;

    var booking = isEmergency
      ? {
          tokenId: existing ? existing.tokenId : "EMG-" + Math.floor(100000 + Math.random() * 900000),
          queueNumber: null,
          priority: "emergency",
          status: existing ? "rescheduled" : "confirmed",
          doctorId: null,
          doctorName: "Assigned on arrival by hospital triage",
          department: "Emergency Triage",
          hospital: state.emergencyHospital,
          room: "Emergency / Priority Desk",
          fee: EMERGENCY_TRIAGE_FEE,
          appointmentDate: state.appointmentDate,
          visitType: "new",
          patientName: patientName,
          age: patientAge,
          gender: patientGender,
          phone: patientPhone,
          email: patientEmail,
          symptoms: symptoms,
          createdAt: existing ? existing.createdAt : new Date().toISOString()
        }
      : {
          tokenId: existing ? existing.tokenId : "OPD-" + Math.floor(100000 + Math.random() * 900000),
          queueNumber: existing && existing.queueNumber !== null ? existing.queueNumber : Math.floor(3 + Math.random() * 14),
          priority: "normal",
          status: existing ? "rescheduled" : "confirmed",
          doctorId: doc.id,
          doctorName: doc.name,
          department: doc.department,
          hospital: doc.hospital,
          room: doc.room,
          fee: doc.fee,
          appointmentDate: state.appointmentDate,
          visitType: state.visitType,
          patientName: patientName,
          age: patientAge,
          gender: patientGender,
          phone: patientPhone,
          email: patientEmail,
          symptoms: symptoms,
          createdAt: existing ? existing.createdAt : new Date().toISOString()
        };

    /*
      TODO (Flask Backend Integration): Submit OPD or Emergency Priority booking
      fetch("/api/opd/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(booking)
      });
    */

    if (existing) {
      state.bookings = state.bookings.map(function (b) { return b.tokenId === booking.tokenId ? booking : b; });
    } else {
      state.bookings.unshift(booking);
    }

    state.reschedulingTokenId = null;
    saveBookings();
    renderSlip(booking);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  document.getElementById("printSlipBtn").addEventListener("click", function () {
    window.print();
  });

  document.getElementById("rescheduleBtn").addEventListener("click", function () {
    var b = state.activeBooking;
    if (!b) return;
    state.reschedulingTokenId = b.tokenId;
    state.priority = b.priority === "emergency" ? "emergency" : "normal";
    if (state.priority === "emergency") {
      state.emergencyHospital = b.hospital;
    } else if (b.doctorId) {
      state.selectedDoctorId = b.doctorId;
    }
    state.appointmentDate = b.appointmentDate;
    appointmentDateInput.value = b.appointmentDate;
    state.visitType = b.visitType || "new";
    document.getElementById("patientName").value = b.patientName;
    document.getElementById("patientAge").value = b.age;
    document.getElementById("patientGender").value = b.gender;
    document.getElementById("patientPhone").value = b.phone;
    document.getElementById("patientEmail").value = b.email || "";
    document.getElementById("patientSymptoms").value = b.symptoms;
    renderDoctors();
    renderEmergencyHospitals();
    renderSummary();
    showForm();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  document.getElementById("cancelBookingBtn").addEventListener("click", function () {
    cancelConfirmBox.hidden = false;
  });

  document.getElementById("keepBookingBtn").addEventListener("click", function () {
    cancelConfirmBox.hidden = true;
  });

  document.getElementById("confirmCancelBtn").addEventListener("click", function () {
    if (!state.activeBooking) return;
    /*
      TODO (Flask Backend Integration): Cancel booking in Flask
      fetch("/api/opd/" + encodeURIComponent(state.activeBooking.tokenId), { method: "DELETE" });
    */
    var cancelled = Object.assign({}, state.activeBooking, { status: "cancelled" });
    state.bookings = state.bookings.map(function (b) { return b.tokenId === cancelled.tokenId ? cancelled : b; });
    saveBookings();
    renderSlip(cancelled);
  });

  function resetToNew() {
    state.reschedulingTokenId = null;
    state.priority = "normal";
    state.visitType = "new";
    state.appointmentDate = getTodayIso();
    appointmentDateInput.value = state.appointmentDate;
    opdForm.reset();
    appointmentDateInput.value = state.appointmentDate;
    clearAllErrors();
    renderDoctors();
    renderEmergencyHospitals();
    renderSummary();
    showForm();
  }

  document.getElementById("bookAnotherBtn").addEventListener("click", function () {
    resetToNew();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  document.getElementById("cancelUpdateBtn").addEventListener("click", resetToNew);

  renderDoctors();
  renderEmergencyHospitals();
  applyPriorityUi();
  renderSummary();
  renderRecentLists();
})();
