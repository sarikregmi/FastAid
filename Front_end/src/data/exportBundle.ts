export const HERO_IMAGE_PATH = '/src/assets/images/fastaid_clinical_hero_1798779354864.jpg';
export const VERIFICATION_IMAGE_PATH = '/src/assets/images/fastaid_license_check_1798779355027.jpg';

export const LOGIN_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>FastAid — Staff &amp; Doctor Portal</title>
    <meta
      name="description"
      content="Sign in or register as a verified FastAid doctor or medical staff member."
    />

    <!-- Google Fonts: Plus Jakarta Sans (headings) & Manrope (body) -->
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Manrope:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
      rel="stylesheet"
    />

    <!--
      Plain HTML/Static Path (works right out of the ZIP):
        <link rel="stylesheet" href="./login.css" />

      Flask Jinja2 Path (when moved into templates/ and static/):
        <link rel="stylesheet" href="{{ url_for('static', filename='login.css') }}" />
    -->
    <link rel="stylesheet" href="./login.css" />
  </head>
  <body>
    <!-- Top Navigation Bar (3 clean zones) -->
    <header class="topbar">
      <div class="container topbar-inner">
        <a href="#hero" class="brand-wordmark">FastAid</a>

        <nav class="topbar-nav" aria-label="Primary navigation">
          <a href="#portal">Portal</a>
          <a href="#verification">Verification</a>
        </nav>

        <a href="#portal" class="topbar-action" id="headerActionBtn">Register Account</a>
      </div>
    </header>

    <main>
      <!--
        Simplified Hero Section — One Message, Strict Hierarchy:
          1st: Main Headline
          2nd: Enlarged Clinical Visual
          3rd: Short Constrained Copy + Single Primary CTA
      -->
      <section class="hero" id="hero">
        <div class="container hero-grid">
          <div class="hero-copy">
            <h1 class="hero-heading">Trusted access for doctors and medical staff.</h1>
            <p class="hero-description">
              FastAid connects licensed responders to assist the public safely. Sign in or verify your original credential to begin.
            </p>
            <div class="hero-cta-wrap">
              <a href="#portal" class="btn-primary hero-cta">Sign In or Register</a>
            </div>
          </div>

          <figure class="hero-media">
            <img
              src="./images/fastaid-hero.jpg"
              alt="FastAid doctor and triage nurse reviewing patient information on a tablet inside a modern clinic"
            />
          </figure>
        </div>
      </section>

      <!-- Dedicated Login & Registration Section (form markup unchanged) -->
      <section class="portal-section" id="portal">
        <div class="container portal-container">
          <!-- Login / Registration Card -->
          <div class="auth-card" aria-live="polite">
            <!-- Confirmation View (shown after successful Sign In or Registration) -->
            <div class="confirmation-view" id="confirmationView" hidden>
              <div class="confirmation-icon" id="confirmationIcon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M20 6L9 17l-5-5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </div>
              <p class="confirmation-kicker" id="confirmationKicker">Application Received</p>
              <h2 class="auth-title" id="confirmationTitle">Verification Pending</h2>
              <p class="auth-subtitle" id="confirmationMessage">
                Your details and original license copy have been captured and are ready for review.
              </p>

              <dl class="summary-list" id="confirmationSummary"></dl>

              <div class="confirmation-preview" id="confirmationLicenseWrap" hidden>
                <img id="confirmationLicenseImg" alt="Submitted license preview" />
                <span id="confirmationLicenseName"></span>
              </div>

              <button type="button" class="btn-primary btn-block" id="resetFlowBtn">
                Return to Sign In
              </button>
            </div>

            <!-- Interactive Form View -->
            <div id="authFormWrap">
              <div class="auth-header">
                <h1 class="auth-title" id="formTitle">Responder Sign In</h1>
                <p class="auth-subtitle" id="formSubtitle">
                  Access FastAid emergency coordination as a verified doctor or medical staff member.
                </p>
              </div>

              <!-- Mode Segmented Control: Sign In | Register -->
              <div class="segmented" role="tablist" aria-label="Authentication mode">
                <button
                  type="button"
                  role="tab"
                  class="segmented-btn is-active"
                  id="modeLoginBtn"
                  data-mode="login"
                  aria-selected="true"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  class="segmented-btn"
                  id="modeRegisterBtn"
                  data-mode="register"
                  aria-selected="false"
                >
                  Register
                </button>
              </div>

              <!-- Role Segmented Control: Doctor | Staff -->
              <div class="field-group">
                <span class="field-label">Account Role</span>
                <div class="role-toggle" role="radiogroup" aria-label="Account role">
                  <button
                    type="button"
                    class="role-btn is-active"
                    id="roleDoctorBtn"
                    data-role="doctor"
                    aria-checked="true"
                  >
                    Doctor
                  </button>
                  <button
                    type="button"
                    class="role-btn"
                    id="roleStaffBtn"
                    data-role="staff"
                    aria-checked="false"
                  >
                    Staff
                  </button>
                </div>
              </div>

              <!-- SIGN IN FORM -->
              <!-- Flask endpoint hint: POST /api/login (application/json) -->
              <form id="loginForm" novalidate>
                <input type="hidden" name="role" id="loginRoleInput" value="doctor" />

                <div class="field-group">
                  <label class="field-label" for="loginIdentifier">Email Address or Phone Number</label>
                  <input
                    class="field-input"
                    type="text"
                    id="loginIdentifier"
                    name="identifier"
                    autocomplete="username"
                    placeholder="doctor@hospital.org or phone number"
                    required
                  />
                  <span class="field-error" id="error-loginIdentifier" role="alert"></span>
                </div>

                <div class="field-group">
                  <div class="label-row">
                    <label class="field-label" for="loginPassword">Password</label>
                    <button type="button" class="text-link" id="toggleLoginPassword">Show</button>
                  </div>
                  <input
                    class="field-input"
                    type="password"
                    id="loginPassword"
                    name="password"
                    autocomplete="current-password"
                    placeholder="Enter your password"
                    required
                  />
                  <span class="field-error" id="error-loginPassword" role="alert"></span>
                </div>

                <div class="form-row-between">
                  <label class="checkbox-label">
                    <input type="checkbox" id="rememberMe" name="remember_me" />
                    <span>Keep me signed in</span>
                  </label>
                  <a href="#support" class="text-link">Need help signing in?</a>
                </div>

                <button type="submit" class="btn-primary btn-block" id="loginSubmitBtn">
                  Sign In as Doctor
                </button>
              </form>

              <!-- REGISTRATION FORM -->
              <!-- Flask endpoint hint: POST /api/register (multipart/form-data) -->
              <form id="registerForm" novalidate hidden>
                <input type="hidden" name="role" id="registerRoleInput" value="doctor" />

                <div class="field-group">
                  <label class="field-label" for="fullName">Full Name</label>
                  <input
                    class="field-input"
                    type="text"
                    id="fullName"
                    name="full_name"
                    autocomplete="name"
                    placeholder="Dr. Sarah Ahmed"
                    required
                  />
                  <span class="field-error" id="error-fullName" role="alert"></span>
                </div>

                <div class="field-grid-2">
                  <div class="field-group">
                    <label class="field-label" for="email">Email Address</label>
                    <input
                      class="field-input"
                      type="email"
                      id="email"
                      name="email"
                      autocomplete="email"
                      placeholder="name@hospital.org"
                      required
                    />
                    <span class="field-error" id="error-email" role="alert"></span>
                  </div>

                  <div class="field-group">
                    <label class="field-label" for="phone">Phone Number</label>
                    <input
                      class="field-input"
                      type="tel"
                      id="phone"
                      name="phone"
                      autocomplete="tel"
                      placeholder="+1 234 567 8900"
                      required
                    />
                    <span class="field-error" id="error-phone" role="alert"></span>
                  </div>
                </div>

                <!-- Dynamic Role-Specific Fields -->
                <div class="field-grid-2">
                  <div class="field-group">
                    <label class="field-label" for="licenseNumber" id="licenseNumberLabel">
                      Medical License Number
                    </label>
                    <input
                      class="field-input"
                      type="text"
                      id="licenseNumber"
                      name="license_number"
                      placeholder="MC-408921"
                      required
                    />
                    <span class="field-error" id="error-licenseNumber" role="alert"></span>
                  </div>

                  <!-- Doctor-only field -->
                  <div class="field-group" id="doctorSpecGroup">
                    <label class="field-label" for="specialization">Specialization</label>
                    <select class="field-input" id="specialization" name="specialization">
                      <option value="">Select specialization</option>
                      <option value="Emergency Medicine">Emergency Medicine</option>
                      <option value="General Practice">General Practice</option>
                      <option value="Internal Medicine">Internal Medicine</option>
                      <option value="Trauma &amp; Surgery">Trauma &amp; Surgery</option>
                      <option value="Pediatrics">Pediatrics</option>
                      <option value="Cardiology">Cardiology</option>
                    </select>
                    <span class="field-error" id="error-specialization" role="alert"></span>
                  </div>

                  <!-- Staff-only field -->
                  <div class="field-group" id="staffDeptGroup" hidden>
                    <label class="field-label" for="department">Department / Role</label>
                    <select class="field-input" id="department" name="department">
                      <option value="">Select role</option>
                      <option value="Registered Nurse">Registered Nurse</option>
                      <option value="Paramedic / EMT">Paramedic / EMT</option>
                      <option value="Triage Coordinator">Triage Coordinator</option>
                      <option value="Pharmacy Staff">Pharmacy Staff</option>
                      <option value="Hospital Administration">Hospital Administration</option>
                    </select>
                    <span class="field-error" id="error-department" role="alert"></span>
                  </div>
                </div>

                <div class="field-group">
                  <label class="field-label" for="facilityName">Primary Hospital / Clinic Name</label>
                  <input
                    class="field-input"
                    type="text"
                    id="facilityName"
                    name="facility_name"
                    placeholder="City General Hospital"
                    required
                  />
                  <span class="field-error" id="error-facilityName" role="alert"></span>
                </div>

                <div class="field-grid-2">
                  <div class="field-group">
                    <div class="label-row">
                      <label class="field-label" for="regPassword">Password</label>
                      <button type="button" class="text-link" id="toggleRegPassword">Show</button>
                    </div>
                    <input
                      class="field-input"
                      type="password"
                      id="regPassword"
                      name="password"
                      autocomplete="new-password"
                      placeholder="At least 8 characters"
                      required
                    />
                    <span class="field-error" id="error-regPassword" role="alert"></span>
                  </div>

                  <div class="field-group">
                    <label class="field-label" for="confirmPassword">Confirm Password</label>
                    <input
                      class="field-input"
                      type="password"
                      id="confirmPassword"
                      name="confirm_password"
                      autocomplete="new-password"
                      placeholder="Re-enter password"
                      required
                    />
                    <span class="field-error" id="error-confirmPassword" role="alert"></span>
                  </div>
                </div>

                <!-- Original License ID Verification (Upload + Camera Capture) -->
                <div class="field-group">
                  <div class="label-row">
                    <label class="field-label" for="licenseFile">Original License Verification</label>
                    <span class="field-hint">JPG, PNG, or PDF · Max 10 MB</span>
                  </div>

                  <div class="capture-switch">
                    <button type="button" class="capture-tab is-active" id="tabUploadBtn">
                      Upload File
                    </button>
                    <button type="button" class="capture-tab" id="tabCameraBtn">
                      Use Camera
                    </button>
                  </div>

                  <!-- Upload Dropzone -->
                  <div class="dropzone" id="uploadPanel" tabindex="0">
                    <input
                      type="file"
                      id="licenseFile"
                      name="license_file"
                      accept="image/jpeg,image/png,application/pdf"
                      hidden
                    />
                    <p class="dropzone-title">Drag and drop your original license here</p>
                    <p class="dropzone-sub">or <button type="button" class="text-link" id="browseFileBtn">browse files</button> from your device</p>
                  </div>

                  <!-- Live Camera Capture Panel -->
                  <div class="camera-panel" id="cameraPanel" hidden>
                    <video id="cameraVideo" autoplay playsinline muted></video>
                    <canvas id="cameraCanvas" hidden></canvas>
                    <p class="camera-status" id="cameraStatus">
                      Hold your original license flat inside the frame with clear lighting.
                    </p>
                    <div class="camera-actions">
                      <button type="button" class="btn-primary" id="capturePhotoBtn">Capture License</button>
                      <button type="button" class="btn-secondary" id="closeCameraBtn">Cancel</button>
                    </div>
                  </div>

                  <!-- Selected File / Captured Snapshot Preview -->
                  <div class="file-preview" id="filePreview" hidden>
                    <img id="previewImg" alt="Original license preview" hidden />
                    <div class="file-preview-pdf" id="previewPdfIcon" hidden>PDF</div>
                    <div class="file-preview-meta">
                      <p class="file-name" id="previewFileName"></p>
                      <p class="file-size" id="previewFileSize"></p>
                    </div>
                    <button type="button" class="text-link" id="removeFileBtn">Remove</button>
                  </div>

                  <span class="field-error" id="error-licenseFile" role="alert"></span>
                </div>

                <label class="checkbox-label consent-row">
                  <input type="checkbox" id="declaration" name="declaration" required />
                  <span>I confirm this license belongs to me and is valid for public-aid verification.</span>
                </label>
                <span class="field-error" id="error-declaration" role="alert"></span>

                <button type="submit" class="btn-primary btn-block" id="registerSubmitBtn">
                  Submit Doctor Registration
                </button>
              </form>

              <p class="auth-footnote" id="authFootnote">
                New to FastAid?
                <button type="button" class="text-link" id="switchModeLink">Create a verified account</button>
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- Verification Guidelines Section -->
      <section class="section" id="verification">
        <div class="container verification-grid">
          <div class="verification-media">
            <img
              src="./images/fastaid-verification.jpg"
              alt="Medical badge lanyard, stethoscope, and pen on a clean stone desk"
            />
          </div>

          <div class="verification-content">
            <h2 class="section-title">Acceptable original licenses</h2>
            <p class="section-lead">
              To keep the public safe, upload or photograph a clear copy of your current original credential. Blurry images, expired cards, or cropped numbers will delay review.
            </p>

            <div class="checklist-row">
              <h3>Doctors &amp; Physicians</h3>
              <p>National or state medical council registration certificate, active license card, or hospital-issued practice ID showing full name and registration number.</p>
            </div>

            <div class="checklist-row">
              <h3>Medical &amp; Triage Staff</h3>
              <p>Nursing council license, EMT or paramedic certification card, pharmacy registration, or verified hospital staff badge with department details.</p>
            </div>

            <div class="checklist-row">
              <h3>Photo &amp; File Requirements</h3>
              <p>Ensure all four corners of the original document are visible, text is readable without glare, and file size is under 10 MB in JPG, PNG, or PDF format.</p>
            </div>
          </div>
        </div>
      </section>
    </main>

    <!-- Footer -->
    <footer class="footer" id="support">
      <div class="container footer-inner">
        <div>
          <p class="footer-brand">FastAid</p>
          <p class="footer-note">Public health responder portal · Doctor &amp; staff onboarding</p>
        </div>
        <div class="footer-links">
          <a href="#portal">Sign In</a>
          <a href="#verification">License Guidelines</a>
        </div>
      </div>
    </footer>

    <!--
      Plain HTML/Static Path:
        <script src="./login.js"></script>

      Flask Jinja2 Path:
        <script src="{{ url_for('static', filename='login.js') }}"></script>
    -->
    <script src="./login.js"></script>
  </body>
</html>
`;

export const LOGIN_CSS = `/* ==========================================================================
   FastAid Staff & Doctor Login Portal — login.css
   Clean, formal, beginner-friendly stylesheet ready for Flask static/
   ========================================================================== */

:root {
  --bg-canvas: #f8fafc;
  --bg-surface: #ffffff;
  --bg-subtle: #f1f5f9;
  --text-primary: #0f172a;
  --text-muted: #475569;
  --text-subtle: #64748b;
  --border-light: #e2e8f0;
  --border-strong: #cbd5e1;
  --accent: #0f766e;
  --accent-hover: #115e59;
  --accent-soft: #f0fdfa;
  --danger: #b91c1c;
  --danger-bg: #fef2f2;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;
  --shadow-card: 0 12px 32px -12px rgba(15, 23, 42, 0.08),
    0 2px 6px rgba(15, 23, 42, 0.03);
  --font-display: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;
  --font-body: "Manrope", system-ui, -apple-system, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
}

body {
  margin: 0;
  font-family: var(--font-body);
  background-color: var(--bg-canvas);
  color: var(--text-primary);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}

img {
  display: block;
  max-width: 100%;
}

button,
input,
select {
  font-family: inherit;
}

[hidden] {
  display: none !important;
}

.container {
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}

/* Top Navigation Bar (quiet matte white layout) */
.topbar {
  background-color: rgba(246, 247, 248, 0.92);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid #e4e7ec;
  position: sticky;
  top: 0;
  z-index: 20;
}

.topbar-inner {
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 32px;
}

.brand-wordmark {
  font-family: var(--font-display);
  font-size: 1.0625rem;
  font-weight: 700;
  color: #111827;
  text-decoration: none;
  letter-spacing: -0.02em;
  white-space: nowrap;
}

.topbar-nav {
  display: flex;
  align-items: center;
  gap: 32px;
}

.topbar-nav a {
  font-size: 0.875rem;
  font-weight: 500;
  color: #525866;
  text-decoration: none;
  white-space: nowrap;
  transition: color 160ms ease;
}

.topbar-nav a:hover {
  color: #111827;
}

.topbar-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 16px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: #344054;
  background-color: #fcfcfd;
  border: 1px solid #d0d5dd;
  border-radius: var(--radius-sm);
  text-decoration: none;
  white-space: nowrap;
  transition: border-color 160ms ease, color 160ms ease;
}

.topbar-action:hover {
  border-color: #98a2b3;
  color: #111827;
}

/* Calm, Balanced Matte White Hero */
.hero {
  background-color: #f6f7f8;
  padding: 96px 0;
}

.hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 64px;
  align-items: start;
}

.portal-section {
  background-color: #eef0f3;
  border-top: 1px solid #e4e7ec;
  padding: 128px 0;
}

.portal-container {
  max-width: 588px;
}

/* 1st Notice: Auth Card */
.auth-card {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  padding: 32px;
  box-shadow: var(--shadow-card);
}

.auth-header {
  margin-bottom: 20px;
}

.auth-title {
  margin: 0 0 6px;
  font-family: var(--font-display);
  font-size: 1.625rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.25;
  color: var(--text-primary);
}

.auth-subtitle {
  margin: 0;
  font-size: 0.9375rem;
  color: var(--text-muted);
  line-height: 1.5;
}

/* Segmented Mode Tabs */
.segmented {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 4px;
  background-color: var(--bg-subtle);
  border-radius: var(--radius-md);
  margin-bottom: 20px;
}

.segmented-btn {
  border: 0;
  background: transparent;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-muted);
  cursor: pointer;
  min-height: 42px;
  transition: background-color 160ms ease, color 160ms ease, box-shadow 160ms ease;
}

.segmented-btn.is-active {
  background-color: var(--bg-surface);
  color: var(--text-primary);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

/* Role Toggle */
.role-toggle {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.role-btn {
  border: 1px solid var(--border-light);
  background-color: var(--bg-surface);
  color: var(--text-muted);
  padding: 10px 16px;
  border-radius: var(--radius-sm);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  min-height: 44px;
  transition: border-color 160ms ease, background-color 160ms ease, color 160ms ease;
}

.role-btn:hover {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.role-btn.is-active {
  border-color: var(--accent);
  background-color: var(--accent-soft);
  color: var(--accent-hover);
}

/* Form Elements */
.field-group {
  margin-bottom: 16px;
}

.field-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.field-label {
  display: block;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 6px;
}

.label-row .field-label {
  margin-bottom: 0;
}

.field-hint {
  font-size: 0.75rem;
  color: var(--text-subtle);
}

.field-input {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  font-size: 0.9375rem;
  color: var(--text-primary);
  background-color: var(--bg-surface);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-sm);
  transition: border-color 150ms ease, box-shadow 150ms ease;
}

.field-input::placeholder {
  color: #94a3b8;
}

.field-input:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.14);
}

.field-input.has-error {
  border-color: var(--danger);
  background-color: var(--danger-bg);
}

.field-error {
  display: block;
  margin-top: 4px;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--danger);
  min-height: 16px;
}

.field-error:empty {
  display: none;
}

.form-row-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 4px 0 20px;
}

.checkbox-label {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 0.8125rem;
  color: var(--text-muted);
  cursor: pointer;
}

.checkbox-label input[type="checkbox"] {
  margin-top: 3px;
  width: 16px;
  height: 16px;
  accent-color: var(--accent);
  flex-shrink: 0;
}

.consent-row {
  margin: 6px 0 14px;
}

.text-link {
  border: 0;
  background: transparent;
  padding: 0;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--accent);
  text-decoration: none;
  cursor: pointer;
}

.text-link:hover {
  color: var(--accent-hover);
  text-decoration: underline;
}

/* Buttons */
.btn-primary,
.btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 10px 20px;
  border-radius: var(--radius-sm);
  font-size: 0.9375rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 160ms ease, border-color 160ms ease;
}

.btn-primary {
  border: 0;
  background-color: var(--accent);
  color: #ffffff;
}

.btn-primary:hover {
  background-color: var(--accent-hover);
}

.btn-primary:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.btn-secondary {
  border: 1px solid var(--border-strong);
  background-color: var(--bg-surface);
  color: var(--text-primary);
}

.btn-secondary:hover {
  background-color: var(--bg-subtle);
}

.btn-block {
  width: 100%;
}

.auth-footnote {
  margin: 20px 0 0;
  text-align: center;
  font-size: 0.875rem;
  color: var(--text-muted);
}

/* License Verification Upload / Camera */
.capture-switch {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 10px;
}

.capture-tab {
  min-height: 38px;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-sm);
  background-color: var(--bg-subtle);
  color: var(--text-muted);
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
}

.capture-tab.is-active {
  background-color: var(--bg-surface);
  border-color: var(--accent);
  color: var(--accent-hover);
}

.dropzone {
  border: 1.5px dashed var(--border-strong);
  border-radius: var(--radius-md);
  background-color: var(--bg-canvas);
  padding: 20px 16px;
  text-align: center;
  cursor: pointer;
  transition: border-color 160ms ease, background-color 160ms ease;
}

.dropzone:hover,
.dropzone.is-dragover {
  border-color: var(--accent);
  background-color: var(--accent-soft);
}

.dropzone-title {
  margin: 0 0 4px;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-primary);
}

.dropzone-sub {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--text-subtle);
}

.camera-panel {
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  background-color: #0f172a;
  padding: 12px;
  color: #f8fafc;
}

.camera-panel video {
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  border-radius: var(--radius-sm);
  background-color: #020617;
}

.camera-status {
  margin: 8px 0 10px;
  font-size: 0.75rem;
  color: #cbd5e1;
  text-align: center;
}

.camera-actions {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
}

.file-preview {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  background-color: var(--bg-canvas);
}

.file-preview img {
  width: 56px;
  height: 44px;
  object-fit: cover;
  border-radius: 4px;
  border: 1px solid var(--border-light);
  flex-shrink: 0;
}

.file-preview-pdf {
  width: 56px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  background-color: var(--bg-subtle);
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 600;
  flex-shrink: 0;
}

.file-preview-meta {
  flex: 1;
  min-width: 0;
}

.file-name {
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-size {
  margin: 0;
  font-size: 0.75rem;
  color: var(--text-subtle);
  font-variant-numeric: tabular-nums;
}

/* Confirmation View */
.confirmation-view {
  padding: 8px 0;
}

.confirmation-icon {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background-color: var(--accent-soft);
  color: var(--accent);
  margin-bottom: 16px;
}

.confirmation-kicker {
  margin: 0 0 4px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--accent);
}

.summary-list {
  margin: 20px 0;
  border-top: 1px solid var(--border-light);
}

.summary-list div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--border-light);
  font-size: 0.875rem;
}

.summary-list dt {
  color: var(--text-subtle);
}

.summary-list dd {
  margin: 0;
  font-weight: 600;
  color: var(--text-primary);
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.confirmation-preview {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 20px;
  padding: 10px;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-sm);
  font-size: 0.8125rem;
  color: var(--text-muted);
}

.confirmation-preview img {
  width: 52px;
  height: 40px;
  object-fit: cover;
  border-radius: 4px;
}

.hero-media {
  margin: 64px 0 0;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(17, 24, 39, 0.05);
  background-color: #eceef1;
}

.hero-media img {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
}

.hero-copy {
  max-width: 440px;
}

.hero-heading {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(2.35rem, 4vw, 3.35rem);
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1.1;
  color: #111827;
}

.hero-description {
  margin: 20px 0 0;
  max-width: 36ch;
  font-size: 0.9375rem;
  color: #525866;
  line-height: 1.65;
}

.hero-cta-wrap {
  margin-top: 32px;
}

.hero-cta {
  text-decoration: none;
  padding: 10px 24px;
  min-height: 44px;
  font-size: 0.875rem;
  background-color: #0f766e;
  color: #ffffff;
}

.hero-cta:hover {
  background-color: #115e59;
}

/* Content Sections — Matte Chalk White Editorial Band */
.section {
  background-color: #fafbfc;
  padding: 128px 0;
  border-top: 1px solid #e4e7ec;
}

.section-alt {
  background-color: var(--bg-surface);
}

.section-title {
  margin: 0 0 16px;
  font-family: var(--font-display);
  font-size: 2rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: var(--text-primary);
}

.section-lead {
  margin: 0 0 40px;
  max-width: 48ch;
  font-size: 1rem;
  color: var(--text-subtle);
}

.verification-grid {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 64px;
  align-items: start;
}

.verification-media {
  border-radius: var(--radius-lg);
  overflow: hidden;
  border: 1px solid var(--border-light);
}

.verification-media img {
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}

.checklist-row {
  padding: 18px 0;
  border-top: 1px solid var(--border-light);
}

.checklist-row h3 {
  margin: 0 0 6px;
  font-family: var(--font-display);
  font-size: 1rem;
  font-weight: 600;
  color: var(--text-primary);
}

.checklist-row p {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-muted);
}

.steps-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 32px;
}

.step-item {
  padding-top: 20px;
  border-top: 1px solid var(--border-strong);
}

.step-number {
  margin: 0 0 10px;
  font-family: var(--font-mono);
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}

.step-item h3 {
  margin: 0 0 8px;
  font-family: var(--font-display);
  font-size: 1.0625rem;
  font-weight: 600;
  color: var(--text-primary);
}

.step-item p {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-muted);
}

/* Footer — Quiet Matte White Bookend */
.footer {
  padding: 48px 0;
  background-color: #f6f7f8;
  border-top: 1px solid #e4e7ec;
  color: #525866;
}

.footer-inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.footer-brand {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 0.9375rem;
  color: #111827;
}

.footer-note {
  margin: 4px 0 0;
  font-size: 0.8125rem;
  color: #525866;
}

.footer-links {
  display: flex;
  gap: 28px;
}

.footer-links a {
  font-size: 0.875rem;
  color: #525866;
  text-decoration: none;
}

.footer-links a:hover {
  color: #111827;
}

/* Focus accessibility */
button:focus-visible,
a:focus-visible,
input:focus-visible,
select:focus-visible,
.dropzone:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

/* Responsive Breakpoints */
@media (max-width: 960px) {
  .topbar-nav {
    display: none;
  }

  .hero-grid,
  .verification-grid,
  .steps-grid {
    grid-template-columns: 1fr;
  }

  .hero-grid {
    gap: 32px;
  }
}

@media (max-width: 560px) {
  .container {
    padding: 0 16px;
  }

  .auth-card {
    padding: 24px 20px;
  }

  .field-grid-2 {
    grid-template-columns: 1fr;
    gap: 0;
  }
}
`;

export const LOGIN_JS = `/* ==========================================================================
   FastAid Staff & Doctor Login Portal — login.js
   Clean vanilla JavaScript with clearly marked Flask integration hooks.
   NO backend is required to preview this file.
   ========================================================================== */

(function () {
  "use strict";

  // Application state
  let currentMode = "login"; // "login" | "register"
  let currentRole = "doctor"; // "doctor" | "staff"
  let selectedLicenseFile = null; // File object (from upload or camera)
  let previewObjectUrl = null;
  let cameraStream = null;

  // Allowed license file types & size cap (10 MB)
  const ALLOWED_TYPES = ["image/jpeg", "image/png", "application/pdf"];
  const MAX_FILE_BYTES = 10 * 1024 * 1024;

  // Cache DOM references
  const headerActionBtn = document.getElementById("headerActionBtn");
  const authFormWrap = document.getElementById("authFormWrap");
  const confirmationView = document.getElementById("confirmationView");
  const confirmationKicker = document.getElementById("confirmationKicker");
  const confirmationTitle = document.getElementById("confirmationTitle");
  const confirmationMessage = document.getElementById("confirmationMessage");
  const confirmationSummary = document.getElementById("confirmationSummary");
  const confirmationLicenseWrap = document.getElementById("confirmationLicenseWrap");
  const confirmationLicenseImg = document.getElementById("confirmationLicenseImg");
  const confirmationLicenseName = document.getElementById("confirmationLicenseName");
  const resetFlowBtn = document.getElementById("resetFlowBtn");

  const formTitle = document.getElementById("formTitle");
  const formSubtitle = document.getElementById("formSubtitle");
  const modeLoginBtn = document.getElementById("modeLoginBtn");
  const modeRegisterBtn = document.getElementById("modeRegisterBtn");
  const roleDoctorBtn = document.getElementById("roleDoctorBtn");
  const roleStaffBtn = document.getElementById("roleStaffBtn");
  const switchModeLink = document.getElementById("switchModeLink");
  const authFootnote = document.getElementById("authFootnote");

  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");
  const loginRoleInput = document.getElementById("loginRoleInput");
  const registerRoleInput = document.getElementById("registerRoleInput");
  const loginSubmitBtn = document.getElementById("loginSubmitBtn");
  const registerSubmitBtn = document.getElementById("registerSubmitBtn");

  const licenseNumberLabel = document.getElementById("licenseNumberLabel");
  const licenseNumberInput = document.getElementById("licenseNumber");
  const doctorSpecGroup = document.getElementById("doctorSpecGroup");
  const staffDeptGroup = document.getElementById("staffDeptGroup");

  const tabUploadBtn = document.getElementById("tabUploadBtn");
  const tabCameraBtn = document.getElementById("tabCameraBtn");
  const uploadPanel = document.getElementById("uploadPanel");
  const browseFileBtn = document.getElementById("browseFileBtn");
  const licenseFileInput = document.getElementById("licenseFile");
  const cameraPanel = document.getElementById("cameraPanel");
  const cameraVideo = document.getElementById("cameraVideo");
  const cameraCanvas = document.getElementById("cameraCanvas");
  const cameraStatus = document.getElementById("cameraStatus");
  const capturePhotoBtn = document.getElementById("capturePhotoBtn");
  const closeCameraBtn = document.getElementById("closeCameraBtn");
  const filePreview = document.getElementById("filePreview");
  const previewImg = document.getElementById("previewImg");
  const previewPdfIcon = document.getElementById("previewPdfIcon");
  const previewFileName = document.getElementById("previewFileName");
  const previewFileSize = document.getElementById("previewFileSize");
  const removeFileBtn = document.getElementById("removeFileBtn");

  // Password visibility toggles
  setupPasswordToggle("toggleLoginPassword", "loginPassword");
  setupPasswordToggle("toggleRegPassword", "regPassword");

  function setupPasswordToggle(btnId, inputId) {
    const btn = document.getElementById(btnId);
    const input = document.getElementById(inputId);
    btn.addEventListener("click", function () {
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      btn.textContent = isHidden ? "Hide" : "Show";
    });
  }

  // Helper: inline validation error display
  function setError(fieldId, message) {
    const el = document.getElementById("error-" + fieldId);
    const input = document.getElementById(fieldId);
    if (el) el.textContent = message || "";
    if (input) {
      if (message) input.classList.add("has-error");
      else input.classList.remove("has-error");
    }
  }

  function clearAllErrors() {
    document.querySelectorAll(".field-error").forEach((el) => {
      el.textContent = "";
    });
    document.querySelectorAll(".field-input.has-error").forEach((el) => {
      el.classList.remove("has-error");
    });
  }

  // Switch between Sign In and Register
  function setMode(mode) {
    currentMode = mode;
    stopCamera();
    clearAllErrors();

    const isLogin = mode === "login";
    modeLoginBtn.classList.toggle("is-active", isLogin);
    modeRegisterBtn.classList.toggle("is-active", !isLogin);
    modeLoginBtn.setAttribute("aria-selected", String(isLogin));
    modeRegisterBtn.setAttribute("aria-selected", String(!isLogin));

    loginForm.hidden = !isLogin;
    registerForm.hidden = isLogin;

    formTitle.textContent = isLogin ? "Responder Sign In" : "Create Responder Account";
    formSubtitle.textContent = isLogin
      ? "Access FastAid emergency coordination as a verified doctor or medical staff member."
      : "Submit your basic credentials and original license for verification review.";

    headerActionBtn.textContent = isLogin ? "Register Account" : "Sign In";
    authFootnote.firstChild.textContent = isLogin
      ? "New to FastAid? "
      : "Already have a verified account? ";
    switchModeLink.textContent = isLogin ? "Create a verified account" : "Sign in here";

    updateRoleUI();
  }

  // Switch between Doctor and Staff
  function setRole(role) {
    currentRole = role;
    clearAllErrors();
    updateRoleUI();
  }

  function updateRoleUI() {
    const isDoctor = currentRole === "doctor";
    roleDoctorBtn.classList.toggle("is-active", isDoctor);
    roleStaffBtn.classList.toggle("is-active", !isDoctor);
    roleDoctorBtn.setAttribute("aria-checked", String(isDoctor));
    roleStaffBtn.setAttribute("aria-checked", String(!isDoctor));

    loginRoleInput.value = currentRole;
    registerRoleInput.value = currentRole;

    loginSubmitBtn.textContent = isDoctor ? "Sign In as Doctor" : "Sign In as Staff";
    registerSubmitBtn.textContent = isDoctor
      ? "Submit Doctor Registration"
      : "Submit Staff Registration";

    licenseNumberLabel.textContent = isDoctor
      ? "Medical License Number"
      : "Staff / Paramedic ID Number";
    licenseNumberInput.placeholder = isDoctor ? "MC-408921" : "ID-20419";

    doctorSpecGroup.hidden = !isDoctor;
    staffDeptGroup.hidden = isDoctor;

    document.getElementById("loginIdentifier").placeholder = isDoctor
      ? "doctor@hospital.org or phone number"
      : "staff@hospital.org or phone number";
  }

  // Format file size neatly
  function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  // Handle selected or captured license file
  function attachLicenseFile(file) {
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("licenseFile", "Please upload a JPG, PNG, or PDF file of your original license.");
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError("licenseFile", "File is too large. Maximum allowed size is 10 MB.");
      return;
    }

    setError("licenseFile", "");
    selectedLicenseFile = file;

    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }

    previewFileName.textContent = file.name;
    previewFileSize.textContent = formatFileSize(file.size);

    if (file.type === "application/pdf") {
      previewImg.hidden = true;
      previewPdfIcon.hidden = false;
    } else {
      previewObjectUrl = URL.createObjectURL(file);
      previewImg.src = previewObjectUrl;
      previewImg.hidden = false;
      previewPdfIcon.hidden = true;
    }

    filePreview.hidden = false;
    uploadPanel.hidden = true;
    stopCamera();
    cameraPanel.hidden = true;
  }

  function clearLicenseFile() {
    selectedLicenseFile = null;
    licenseFileInput.value = "";
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }
    filePreview.hidden = true;
    uploadPanel.hidden = false;
    tabUploadBtn.classList.add("is-active");
    tabCameraBtn.classList.remove("is-active");
  }

  // Camera capture helpers
  async function startCamera() {
    tabCameraBtn.classList.add("is-active");
    tabUploadBtn.classList.remove("is-active");
    uploadPanel.hidden = true;
    filePreview.hidden = true;
    cameraPanel.hidden = false;
    cameraStatus.textContent = "Requesting camera permission...";

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraStatus.textContent =
        "Camera access is not supported in this browser. Please switch to Upload File.";
      return;
    }

    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      cameraVideo.srcObject = cameraStream;
      cameraStatus.textContent = "Hold your original license flat inside the frame and capture.";
    } catch (err) {
      cameraStatus.textContent =
        "Unable to access camera. Check browser permissions or upload a photo instead.";
    }
  }

  function stopCamera() {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      cameraStream = null;
    }
    cameraVideo.srcObject = null;
  }

  function captureSnapshot() {
    if (!cameraStream || !cameraVideo.videoWidth) {
      cameraStatus.textContent = "Camera feed is not ready yet. Please wait a moment.";
      return;
    }
    cameraCanvas.width = cameraVideo.videoWidth;
    cameraCanvas.height = cameraVideo.videoHeight;
    const ctx = cameraCanvas.getContext("2d");
    ctx.drawImage(cameraVideo, 0, 0);

    cameraCanvas.toBlob(
      function (blob) {
        if (!blob) return;
        const captured = new File([blob], "original-license-capture.jpg", {
          type: "image/jpeg",
        });
        attachLicenseFile(captured);
      },
      "image/jpeg",
      0.9
    );
  }

  // Event listeners for controls
  modeLoginBtn.addEventListener("click", () => setMode("login"));
  modeRegisterBtn.addEventListener("click", () => setMode("register"));
  switchModeLink.addEventListener("click", () =>
    setMode(currentMode === "login" ? "register" : "login")
  );
  headerActionBtn.addEventListener("click", (e) => {
    e.preventDefault();
    setMode(currentMode === "login" ? "register" : "login");
    document.getElementById("portal").scrollIntoView({ behavior: "smooth" });
  });

  roleDoctorBtn.addEventListener("click", () => setRole("doctor"));
  roleStaffBtn.addEventListener("click", () => setRole("staff"));

  tabUploadBtn.addEventListener("click", () => {
    stopCamera();
    cameraPanel.hidden = true;
    tabUploadBtn.classList.add("is-active");
    tabCameraBtn.classList.remove("is-active");
    if (!selectedLicenseFile) uploadPanel.hidden = false;
    else filePreview.hidden = false;
  });
  tabCameraBtn.addEventListener("click", startCamera);
  closeCameraBtn.addEventListener("click", () => {
    stopCamera();
    cameraPanel.hidden = true;
    tabUploadBtn.classList.add("is-active");
    tabCameraBtn.classList.remove("is-active");
    if (!selectedLicenseFile) uploadPanel.hidden = false;
    else filePreview.hidden = false;
  });
  capturePhotoBtn.addEventListener("click", captureSnapshot);

  browseFileBtn.addEventListener("click", () => licenseFileInput.click());
  uploadPanel.addEventListener("click", (e) => {
    if (e.target !== browseFileBtn) licenseFileInput.click();
  });
  licenseFileInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) attachLicenseFile(e.target.files[0]);
  });
  removeFileBtn.addEventListener("click", clearLicenseFile);

  // Drag & drop support
  ["dragenter", "dragover"].forEach((evt) => {
    uploadPanel.addEventListener(evt, (e) => {
      e.preventDefault();
      uploadPanel.classList.add("is-dragover");
    });
  });
  ["dragleave", "drop"].forEach((evt) => {
    uploadPanel.addEventListener(evt, (e) => {
      e.preventDefault();
      uploadPanel.classList.remove("is-dragover");
    });
  });
  uploadPanel.addEventListener("drop", (e) => {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      attachLicenseFile(e.dataTransfer.files[0]);
    }
  });

  // Reset confirmation screen
  resetFlowBtn.addEventListener("click", () => {
    confirmationView.hidden = true;
    authFormWrap.hidden = false;
    clearLicenseFile();
    loginForm.reset();
    registerForm.reset();
    setMode("login");
  });

  // Show confirmation summary helper
  function showConfirmation({ kicker, title, message, rows, licenseFile }) {
    confirmationKicker.textContent = kicker;
    confirmationTitle.textContent = title;
    confirmationMessage.textContent = message;

    confirmationSummary.innerHTML = "";
    rows.forEach(([label, value]) => {
      const wrap = document.createElement("div");
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = value;
      wrap.appendChild(dt);
      wrap.appendChild(dd);
      confirmationSummary.appendChild(wrap);
    });

    if (licenseFile && licenseFile.type.startsWith("image/") && previewObjectUrl) {
      confirmationLicenseImg.src = previewObjectUrl;
      confirmationLicenseImg.hidden = false;
      confirmationLicenseName.textContent = licenseFile.name;
      confirmationLicenseWrap.hidden = false;
    } else if (licenseFile) {
      confirmationLicenseImg.hidden = true;
      confirmationLicenseName.textContent = licenseFile.name + " (PDF attached)";
      confirmationLicenseWrap.hidden = false;
    } else {
      confirmationLicenseWrap.hidden = true;
    }

    authFormWrap.hidden = true;
    confirmationView.hidden = false;
  }

  // Handle Sign In Submit
  loginForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    clearAllErrors();

    const identifier = document.getElementById("loginIdentifier").value.trim();
    const password = document.getElementById("loginPassword").value;
    const rememberMe = document.getElementById("rememberMe").checked;

    let valid = true;
    if (!identifier) {
      setError("loginIdentifier", "Enter your registered email address or phone number.");
      valid = false;
    }
    if (!password || password.length < 6) {
      setError("loginPassword", "Enter your password (minimum 6 characters).");
      valid = false;
    }
    if (!valid) return;

    const payload = {
      role: currentRole,
      identifier: identifier,
      password: password,
      remember_me: rememberMe,
    };

    loginSubmitBtn.disabled = true;
    loginSubmitBtn.textContent = "Checking credentials...";

    /*
      TODO (Flask Backend Integration):
      Replace the preview timeout below with your Flask API call:

      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        setError("loginPassword", result.message || "Invalid credentials.");
        return;
      }
      window.location.href = result.redirect_url || "/dashboard";
    */

    setTimeout(() => {
      loginSubmitBtn.disabled = false;
      updateRoleUI();
      showConfirmation({
        kicker: "Signed In",
        title: "Access granted",
        message:
          "Welcome back. Your responder credentials have been verified.",
        rows: [
          ["Role", currentRole === "doctor" ? "Doctor" : "Staff"],
          ["Account", payload.identifier],
          ["Remember Me", rememberMe ? "Yes" : "No"],
        ],
      });
    }, 500);
  });

  // Handle Registration Submit
  registerForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    clearAllErrors();

    const fullName = document.getElementById("fullName").value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const licenseNumber = licenseNumberInput.value.trim();
    const specialization = document.getElementById("specialization").value;
    const department = document.getElementById("department").value;
    const facilityName = document.getElementById("facilityName").value.trim();
    const password = document.getElementById("regPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const declaration = document.getElementById("declaration").checked;

    const emailRegex = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
    const digitsOnly = phone.replace(/\\D/g, "");

    let valid = true;
    if (fullName.length < 3) {
      setError("fullName", "Please enter your full legal name.");
      valid = false;
    }
    if (!emailRegex.test(email)) {
      setError("email", "Please enter a valid email address.");
      valid = false;
    }
    if (digitsOnly.length < 8) {
      setError("phone", "Please enter a valid phone number.");
      valid = false;
    }
    if (!licenseNumber) {
      setError("licenseNumber", "Enter your license or staff ID number.");
      valid = false;
    }
    if (currentRole === "doctor" && !specialization) {
      setError("specialization", "Select your medical specialization.");
      valid = false;
    }
    if (currentRole === "staff" && !department) {
      setError("department", "Select your department or staff role.");
      valid = false;
    }
    if (!facilityName) {
      setError("facilityName", "Enter your hospital or clinic name.");
      valid = false;
    }
    if (password.length < 8) {
      setError("regPassword", "Password must be at least 8 characters long.");
      valid = false;
    }
    if (password !== confirmPassword) {
      setError("confirmPassword", "Passwords do not match.");
      valid = false;
    }
    if (!selectedLicenseFile) {
      setError("licenseFile", "Please upload or photograph your original license.");
      valid = false;
    }
    if (!declaration) {
      setError("declaration", "Confirm that the submitted license belongs to you.");
      valid = false;
    }
    if (!valid) return;

    // Build multipart FormData ready for Flask request.form & request.files
    const formData = new FormData();
    formData.append("role", currentRole);
    formData.append("full_name", fullName);
    formData.append("email", email);
    formData.append("phone", phone);
    formData.append("password", password);
    formData.append("license_number", licenseNumber);
    formData.append(
      currentRole === "doctor" ? "specialization" : "department",
      currentRole === "doctor" ? specialization : department
    );
    formData.append("facility_name", facilityName);
    formData.append("license_file", selectedLicenseFile);

    registerSubmitBtn.disabled = true;
    registerSubmitBtn.textContent = "Submitting application...";

    /*
      TODO (Flask Backend Integration):
      Replace the preview timeout below with your Flask multipart POST call:

      const response = await fetch("/api/register", {
        method: "POST",
        body: formData, // Do NOT set Content-Type manually for FormData
      });
      const result = await response.json();
      if (!response.ok) {
        setError("email", result.message || "Could not submit registration.");
        return;
      }
      // result.reference_id can be displayed in the confirmation view
    */

    const referenceId = "FA-" + Math.floor(100000 + Math.random() * 900000);

    setTimeout(() => {
      registerSubmitBtn.disabled = false;
      updateRoleUI();
      showConfirmation({
        kicker: "Application Submitted · Pending Review",
        title: "Verification in progress",
        message:
          "Thank you for registering with FastAid. Your credentials and original license are queued for review. Keep your reference ID below.",
        rows: [
          ["Reference ID", referenceId],
          ["Role", currentRole === "doctor" ? "Doctor" : "Staff"],
          ["Applicant", fullName],
          ["License No.", licenseNumber],
          [
            currentRole === "doctor" ? "Specialization" : "Department",
            currentRole === "doctor" ? specialization : department,
          ],
          ["Facility", facilityName],
        ],
        licenseFile: selectedLicenseFile,
      });
    }, 600);
  });

  // Clean up webcam stream if page closes
  window.addEventListener("beforeunload", stopCamera);
})();
`;

export const FLASK_GUIDE_MD = `# FastAid Login Portal — Flask Backend Hand-Off Guide

No backend code is included in this folder. These files are pure, standalone HTML, CSS, and JavaScript designed to drop straight into a Flask project.

## Folder Contents

- \`login.html\` — Semantic login & registration page (Doctor & Staff roles + license upload/camera)
- \`login.css\` — Clean clinical stylesheet using CSS variables
- \`login.js\` — Validation, role switching, upload/camera preview, and commented \`fetch()\` hooks
- \`images/fastaid-hero.jpg\` — Hero clinical photograph
- \`images/fastaid-verification.jpg\` — Verification guidelines photograph
- \`FLASK_GUIDE.md\` — This integration guide

---

## Step 1: Move files into your Flask project structure

Place the files inside Flask's default folders:

\`\`\`text
your_flask_app/
├── app.py
├── templates/
│   └── login.html
└── static/
    ├── login.css
    ├── login.js
    └── images/
        ├── fastaid-hero.jpg
        └── fastaid-verification.jpg
\`\`\`

## Step 2: Update asset paths in \`login.html\`

Replace the relative paths in \`login.html\` with Flask's \`url_for()\`:

\`\`\`html
<link rel="stylesheet" href="{{ url_for('static', filename='login.css') }}" />
<img src="{{ url_for('static', filename='images/fastaid-hero.jpg') }}" alt="..." />
<img src="{{ url_for('static', filename='images/fastaid-verification.jpg') }}" alt="..." />
<script src="{{ url_for('static', filename='login.js') }}"></script>
\`\`\`

---

## Step 3: Expected API Endpoints & Field Names

### 1. \`POST /api/login\` (\`application/json\`)

| JSON Key | Type | Description |
| :--- | :--- | :--- |
| \`role\` | string | \`"doctor"\` or \`"staff"\` |
| \`identifier\` | string | Registered email address or phone number |
| \`password\` | string | Plain password over HTTPS (hash/verify in Flask) |
| \`remember_me\` | boolean | Optional persistent session preference |

Expected error response (\`401\`): \`{ "message": "Invalid email or password." }\`  
Expected success response (\`200\`): \`{ "redirect_url": "/dashboard" }\`

### 2. \`POST /api/register\` (\`multipart/form-data\`)

| Form Key | Source in Flask | Description |
| :--- | :--- | :--- |
| \`role\` | \`request.form.get("role")\` | \`"doctor"\` or \`"staff"\` |
| \`full_name\` | \`request.form.get("full_name")\` | Applicant full legal name |
| \`email\` | \`request.form.get("email")\` | Email address |
| \`phone\` | \`request.form.get("phone")\` | Phone number |
| \`password\` | \`request.form.get("password")\` | Hash with Werkzeug \`generate_password_hash()\` |
| \`license_number\` | \`request.form.get("license_number")\` | Medical license or Staff ID number |
| \`specialization\` | \`request.form.get("specialization")\` | Sent when \`role == "doctor"\` |
| \`department\` | \`request.form.get("department")\` | Sent when \`role == "staff"\` |
| \`facility_name\` | \`request.form.get("facility_name")\` | Hospital or clinic name |
| \`license_file\` | \`request.files.get("license_file")\` | Uploaded or camera-captured JPG, PNG, or PDF (max 10 MB) |

> Security note for your teammate: Always validate file extension/MIME type on the server, rename uploaded files with \`secure_filename()\` + a unique ID, store license files outside \`static/\` so the public cannot browse them, and hash all passwords before saving to the database.

---

## Step 4: Connect \`fetch()\` inside \`login.js\`

Search for \`TODO (Flask Backend Integration)\` inside \`login.js\`. Uncomment the two \`fetch()\` blocks for \`/api/login\` and \`/api/register\` and remove the temporary \`setTimeout()\` preview block.
`;

export interface FieldContractRow {
  endpoint: string;
  key: string;
  type: string;
  notes: string;
}

export const FIELD_CONTRACTS: FieldContractRow[] = [
  { endpoint: 'POST /api/login', key: 'role', type: 'JSON string', notes: '"doctor" or "staff"' },
  { endpoint: 'POST /api/login', key: 'identifier', type: 'JSON string', notes: 'Email or registered phone number' },
  { endpoint: 'POST /api/login', key: 'password', type: 'JSON string', notes: 'Verify hash server-side in Flask' },
  { endpoint: 'POST /api/login', key: 'remember_me', type: 'JSON boolean', notes: 'Optional persistent session toggle' },
  { endpoint: 'POST /api/register', key: 'role', type: 'form field', notes: '"doctor" or "staff"' },
  { endpoint: 'POST /api/register', key: 'full_name', type: 'form field', notes: 'Applicant full legal name' },
  { endpoint: 'POST /api/register', key: 'email / phone', type: 'form field', notes: 'Primary contact credentials' },
  { endpoint: 'POST /api/register', key: 'license_number', type: 'form field', notes: 'Medical license or Staff ID number' },
  { endpoint: 'POST /api/register', key: 'specialization / department', type: 'form field', notes: 'Role-specific field' },
  { endpoint: 'POST /api/register', key: 'facility_name', type: 'form field', notes: 'Hospital or clinic name' },
  { endpoint: 'POST /api/register', key: 'license_file', type: 'file upload', notes: 'JPG, PNG, or PDF (max 10 MB)' },
];
