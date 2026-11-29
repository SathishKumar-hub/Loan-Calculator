/* ==============================================================
   JENSI ATOZ SOLUTIONS — LOAN CALCULATOR & REPAYMENT ENGINE
   ============================================================== */
// ─── STATE ───────────────────────────────────────────
const state = {
  loan: 500000000, // ₹ 50 Crore default
  interestRate: 9.6, // % per year
  commissionPct: 12.5, // %
  tenure: 3, // years
  interestMethod: "flat", // "flat" | "reducing"
  upfrontCommission: true, // true | false
  // Tax assumptions (One-shot calculation on overall loan amount)
  incomeTaxRate: 22, // 22%
  surchargeRate: 10, // 10%
  cessRate: 4, // 4%
};

// Constants
const LOAN_MIN = 10000000; // ₹ 1 Crore minimum for flexible manual input
const LOAN_MAX = 200000000000; // 20,000 Crore
const LOAN_STEP = 10000000; // 1 Crore step

// ─── FORMATTERS ──────────────────────────────────────
function formatIndianNumber(num, decimals = 0) {
  const abs = Math.abs(num);
  const fixed = abs.toFixed(decimals);
  const [intPartRaw, decPart] = fixed.split(".");
  let intPart = intPartRaw;
  let formatted = "";

  if (intPart.length > 3) {
    formatted = "," + intPart.slice(-3);
    intPart = intPart.slice(0, -3);
    while (intPart.length > 2) {
      formatted = "," + intPart.slice(-2) + formatted;
      intPart = intPart.slice(0, -2);
    }
    formatted = intPart + formatted;
  } else {
    formatted = intPart;
  }

  const sign = num < 0 ? "-" : "";
  return sign + formatted + (decimals > 0 ? "." + decPart : "");
}

function formatINR(num, decimals = 0) {
  if (Math.abs(num) < 0.005 && decimals === 0) return "₹ 0";
  return "₹ " + formatIndianNumber(num, decimals);
}

function formatINR2(num) {
  const clean = Math.abs(num) < 0.005 ? 0 : num;
  return "₹" + formatIndianNumber(clean, 2);
}

function formatPdfINR(num) {
  const clean = Math.abs(num) < 0.005 ? 0 : num;
  return "INR " + formatIndianNumber(clean, 2);
}

function yearsLabel(y) {
  const months = y * 12;
  return `${y} Year${y !== 1 ? "s" : ""} (${months} Months)`;
}

function croreValueText(val) {
  const cr = val / 10000000;
  if (cr >= 1) {
    const formatted = cr % 1 === 0 ? formatIndianNumber(cr, 0) : cr.toFixed(2);
    return `${formatted} Crore`;
  }
  const lakh = val / 100000;
  return `${lakh % 1 === 0 ? formatIndianNumber(lakh, 0) : lakh.toFixed(2)} Lakh`;
}

function croreTitleText(val) {
  const cr = val / 10000000;
  if (cr >= 1) {
    const formatted = cr % 1 === 0 ? formatIndianNumber(cr, 0) : cr.toFixed(2);
    return `₹${formatted} CRORE`;
  }
  const lakh = val / 100000;
  return `₹${lakh % 1 === 0 ? formatIndianNumber(lakh, 0) : lakh.toFixed(2)} LAKH`;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

// ─── SLIDER FILL ─────────────────────────────────────
function updateSliderFill(slider, min, max, val) {
  const clampedVal = clamp(val, min, max);
  const pct = ((clampedVal - min) / (max - min)) * 100;
  slider.style.background = `linear-gradient(to right,
    #2563eb 0%, #0d9488 ${pct}%,
    #e2e8f0 ${pct}%, #e2e8f0 100%)`;
}

// ─── CORE CALCULATIONS & MONTHLY SCHEDULE ────────────
function calculate() {
  const {
    loan,
    interestRate,
    commissionPct,
    tenure,
    interestMethod,
    upfrontCommission,
  } = state;
  const months = tenure * 12;
  const monthlyRatePct = interestRate / 12;
  const monthlyRate = monthlyRatePct / 100;

  const fullCommissionAmt = loan * (commissionPct / 100);
  const commissionAmt = upfrontCommission ? fullCommissionAmt : 0;
  const receivable = loan - commissionAmt;

  const isFlat = interestMethod === "flat";
  const monthlyPrincipal = months > 0 ? loan / months : 0;
  const schedule = [];
  let remaining = loan;
  let totalInterest = 0;
  let totalPrincipalPaid = 0;
  let totalRepayment = 0;
  let firstYearInterest = 0;

  for (let m = 1; m <= months; m++) {
    const openingPrincipal = remaining;
    const principalPaid = m === months ? openingPrincipal : monthlyPrincipal;
    const interest =
      interestMethod === "flat"
        ? loan * monthlyRate
        : openingPrincipal * monthlyRate;
    const totalPayment = principalPaid + interest;
    const closingPrincipal = Math.max(0, openingPrincipal - principalPaid);

    schedule.push({
      month: m,
      openingPrincipal,
      principalPaid,
      interest,
      totalPayment,
      closingPrincipal,
    });

    totalInterest += interest;
    totalPrincipalPaid += principalPaid;
    totalRepayment += totalPayment;
    if (m <= 12) {
      firstYearInterest += interest;
    }
    remaining = closingPrincipal;
  }

  const firstMonthInterest = schedule.length ? schedule[0].interest : 0;
  const avgMonthlyInterest = months > 0 ? totalInterest / months : 0;
  const yearlyInterestAmount = isFlat
    ? loan * (interestRate / 100)
    : firstYearInterest;
  const avgYearlyInterest = tenure > 0 ? totalInterest / tenure : 0;

  return {
    months,
    monthlyRatePct,
    monthlyPrincipal,
    fullCommissionAmt,
    commissionAmt,
    receivable,
    firstMonthInterest,
    avgMonthlyInterest,
    firstYearInterest,
    yearlyInterestAmount,
    avgYearlyInterest,
    totalInterest,
    totalPrincipalPaid,
    totalRepayment,
    schedule,
  };
}

// ─── LOAN INPUT MODE ACTIONS ─────────────────────────
function setInterestMethod(method) {
  state.interestMethod = method === "reducing" ? "reducing" : "flat";
  document
    .getElementById("btnFlatInterest")
    .classList.toggle("active", state.interestMethod === "flat");
  document
    .getElementById("btnReducingInterest")
    .classList.toggle("active", state.interestMethod === "reducing");

  document.getElementById("methodHint").textContent =
    state.interestMethod === "flat"
      ? "Flat interest calculated on the full principal each month"
      : "Reducing balance with equal monthly principal repayment";

  updateCalcUI();
  updateTaxUI();
}

function toggleUpfrontCommission() {
  const toggle = document.getElementById("upfrontCommissionToggle");
  state.upfrontCommission = toggle.checked;
  updateCommissionHint();
  updateCalcUI();
  updateTaxUI();
}

function updateCommissionHint() {
  const commInputRow = document.getElementById("commissionInputRow");
  const commHint = document.getElementById("commissionHint");
  commInputRow.classList.toggle("disabled-look", !state.upfrontCommission);
  commHint.textContent = state.upfrontCommission
    ? `${state.commissionPct.toFixed(2)}% deducted upfront from borrower receivable`
    : `Upfront deduction off (${state.commissionPct.toFixed(2)}% not deducted from disbursement)`;
}

// ─── UPDATE CALC UI ──────────────────────────────────
function updateCalcUI() {
  const r = calculate();
  const isFlat = state.interestMethod === "flat";

  document.getElementById("receivableAmount").textContent = formatINR(
    r.receivable,
  );
  document.getElementById("receivableNote").textContent = state.upfrontCommission
    ? `(Excluded ${state.commissionPct.toFixed(2)}% Upfront Commission: ${formatINR(r.commissionAmt)})`
    : `(Full 100% loan disbursed · Upfront commission deduction disabled)`;

  const yearlyLabelEl = document.getElementById("yearlyInterestLabel");
  if (yearlyLabelEl) {
    yearlyLabelEl.textContent = isFlat
      ? "Yearly Interest Amount"
      : "First Year Interest Amount";
  }
  const yearlyValEl = document.getElementById("yearlyInterest");
  if (yearlyValEl) {
    yearlyValEl.textContent = `${formatINR(r.yearlyInterestAmount)} / yr`;
  }
  const yearlyNoteEl = document.getElementById("yearlyNote");
  if (yearlyNoteEl) {
    yearlyNoteEl.textContent = isFlat
      ? `(Based on ${state.interestRate.toFixed(2)}% yearly interest · Flat)`
      : `(Decreases yearly · Avg ${formatINR(r.avgYearlyInterest)} / yr)`;
  }

  document.getElementById("tenureDisplay").textContent = yearsLabel(
    state.tenure,
  );
  document.getElementById("methodSummaryNote").textContent = isFlat
    ? "Method: Flat Interest · Equal Monthly Principal"
    : "Method: Reducing Balance · Equal Monthly Principal";

  // Breakdown
  document.getElementById("bd-loan").textContent = formatINR(state.loan);
  document.getElementById("bd-commission").textContent = state.upfrontCommission
    ? formatINR(r.commissionAmt)
    : "₹ 0 (Not deducted)";
  document.getElementById("bd-principal").textContent =
    `${formatINR(r.monthlyPrincipal)} / mo`;
  const bdYearlyLabel = document.getElementById("bd-yearlyLabel");
  if (bdYearlyLabel) {
    bdYearlyLabel.textContent = isFlat ? "Yearly Interest" : "First Year Interest";
  }
  const bdYearlyVal = document.getElementById("bd-yearly");
  if (bdYearlyVal) {
    bdYearlyVal.textContent = `${formatINR(r.yearlyInterestAmount)} / yr`;
  }
  document.getElementById("bd-totalInterest").textContent = formatINR(
    r.totalInterest,
  );
  document.getElementById("bd-totalRepayment").textContent = formatINR(
    r.totalRepayment,
  );
  document.getElementById("bd-term").textContent = yearsLabel(state.tenure);
  document.getElementById("bd-note").textContent = state.upfrontCommission
    ? "Upfront commission is deducted from the disbursed loan amount."
    : "Upfront commission deduction is turned off; 100% of principal is disbursed.";

  // Update Page 2 teaser title and subtitle
  const titleText = `${croreTitleText(state.loan)} LOAN – REPAYMENT SUMMARY`;
  const p2TeaserTitle = document.getElementById("p2-teaser-title");
  if (p2TeaserTitle) p2TeaserTitle.textContent = titleText;
  const p2TeaserSub = document.getElementById("p2-teaser-sub");
  if (p2TeaserSub) {
    p2TeaserSub.textContent = `Access the complete repayment breakdown, interest period data, and monthly repayment schedule customized to your ${yearsLabel(state.tenure)} loan.`;
  }
}

// ─── INPUT → STATE SYNC ──────────────────────────────
function parseLoanText(txt) {
  return parseInt(String(txt).replace(/[^\d]/g, ""), 10) || 0;
}

function formatLoanDisplay(val) {
  return formatINR(val).replace("₹ ", "");
}

function updateLoanExactHint(val) {
  const exactEl = document.getElementById("loanExactCr");
  if (exactEl) {
    exactEl.textContent = croreValueText(val);
  }
}

// ─── SETUP LISTENERS ─────────────────────────────────
function setupListeners() {
  const loanAmtInput = document.getElementById("loanAmount");
  const loanSlider = document.getElementById("loanSlider");

  function commitLoanInput() {
    const raw = parseLoanText(loanAmtInput.value);
    const clamped = clamp(raw, LOAN_MIN, LOAN_MAX);
    state.loan = clamped;
    loanAmtInput.value = formatLoanDisplay(state.loan);
    loanSlider.value = state.loan;
    updateSliderFill(loanSlider, LOAN_MIN, LOAN_MAX, state.loan);
    updateLoanExactHint(state.loan);
    updateCalcUI();
    updateTaxUI();
  }

  loanAmtInput.addEventListener("input", () => {
    const raw = parseLoanText(loanAmtInput.value);
    if (raw > 0) {
      updateLoanExactHint(raw);
    }
  });

  loanAmtInput.addEventListener("blur", commitLoanInput);
  loanAmtInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") loanAmtInput.blur();
  });

  loanSlider.addEventListener("input", () => {
    state.loan = parseInt(loanSlider.value, 10);
    loanAmtInput.value = formatLoanDisplay(state.loan);
    updateSliderFill(loanSlider, LOAN_MIN, LOAN_MAX, state.loan);
    updateLoanExactHint(state.loan);
    updateCalcUI();
  });

  // ── Interest Rate ──
  const intInput = document.getElementById("interestRate");
  const intSlider = document.getElementById("interestSlider");
  const intHint = document.getElementById("interestHint");

  function syncInterest(val, updateInputField = true) {
    state.interestRate = clamp(val, 0, 36);
    if (updateInputField) intInput.value = state.interestRate;
    intSlider.value = state.interestRate;
    updateSliderFill(intSlider, 0, 36, state.interestRate);
    intHint.textContent = `${state.interestRate.toFixed(2)}% per year`;
    updateCalcUI();
  }

  intInput.addEventListener("input", () => {
    const parsed = parseFloat(intInput.value);
    if (!Number.isNaN(parsed)) syncInterest(parsed, false);
  });
  intInput.addEventListener("change", () => {
    const parsed = parseFloat(intInput.value);
    syncInterest(Number.isNaN(parsed) ? 0 : parsed, true);
  });
  intSlider.addEventListener("input", () =>
    syncInterest(parseFloat(intSlider.value), true),
  );

  // ── Commission ──
  const commInput = document.getElementById("commissionRate");
  const commSlider = document.getElementById("commissionSlider");

  function syncCommission(val, updateInputField = true) {
    state.commissionPct = clamp(val, 0, 30);
    if (updateInputField) commInput.value = state.commissionPct;
    commSlider.value = state.commissionPct;
    updateSliderFill(commSlider, 0, 30, state.commissionPct);
    updateCommissionHint();
    updateCalcUI();
  }

  commInput.addEventListener("input", () => {
    const parsed = parseFloat(commInput.value);
    if (!Number.isNaN(parsed)) syncCommission(parsed, false);
  });
  commInput.addEventListener("change", () => {
    const parsed = parseFloat(commInput.value);
    syncCommission(Number.isNaN(parsed) ? 0 : parsed, true);
  });
  commSlider.addEventListener("input", () =>
    syncCommission(parseFloat(commSlider.value), true),
  );

  // ── Tenure ──
  const tenInput = document.getElementById("tenure");
  const tenSlider = document.getElementById("tenureSlider");
  const tenHint = document.getElementById("tenureHint");

  function syncTenure(val, updateInputField = true) {
    state.tenure = clamp(Math.round(val), 1, 30);
    if (updateInputField) tenInput.value = state.tenure;
    tenSlider.value = state.tenure;
    updateSliderFill(tenSlider, 1, 30, state.tenure);
    tenHint.textContent = yearsLabel(state.tenure);
    updateCalcUI();
  }

  tenInput.addEventListener("input", () => {
    const parsed = parseInt(tenInput.value, 10);
    if (!Number.isNaN(parsed)) syncTenure(parsed, false);
  });
  tenInput.addEventListener("change", () => {
    const parsed = parseInt(tenInput.value, 10);
    syncTenure(Number.isNaN(parsed) ? 1 : parsed, true);
  });
  tenSlider.addEventListener("input", () =>
    syncTenure(parseInt(tenSlider.value, 10), true),
  );

  // Init fills & hints
  updateSliderFill(loanSlider, LOAN_MIN, LOAN_MAX, state.loan);
  updateSliderFill(intSlider, 0, 36, state.interestRate);
  updateSliderFill(commSlider, 0, 30, state.commissionPct);
  updateSliderFill(tenSlider, 1, 30, state.tenure);
  updateCommissionHint();
  updateLoanExactHint(state.loan);
}

// ─── BREAKDOWN TOGGLE ────────────────────────────────
let breakdownOpen = false;
function toggleBreakdown() {
  breakdownOpen = !breakdownOpen;
  const panel = document.getElementById("breakdownDetails");
  const btn = document.getElementById("breakdownBtn");
  panel.classList.toggle("hidden", !breakdownOpen);
  btn.innerHTML = breakdownOpen
    ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg> Hide full breakdown`
    : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg> Show full breakdown`;
}

// ─── PAGE NAVIGATION (PAGE 1, PAGE 2, PAGE 3) ─────────
function setActivePage(pageId) {
  document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
  const target = document.getElementById(pageId);
  if (target) {
    target.classList.add("active");
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showCalculatorPage() {
  setActivePage("page-calculator");
}

function showTaxPage() {
  updateTaxUI();
  setActivePage("page-tax");
}

function showRepaymentPage() {
  updateTaxUI();
  setActivePage("page-repayment");
}

// ─── TAX & SCHEDULE UI ───────────────────────────────
function parseTaxRate(id, fallback) {
  const el = document.getElementById(id);
  if (!el) return fallback;
  const raw = parseFloat(el.value);
  return Number.isNaN(raw) ? fallback : clamp(raw, 0, 100);
}

function recalcTax() {
  state.incomeTaxRate = parseTaxRate("incomeTaxRate", 22);
  state.surchargeRate = parseTaxRate("surchargeRate", 10);
  state.cessRate = parseTaxRate("cessRate", 4);
  updateTaxUI();
}

function updateTaxUI() {
  const r = calculate();
  const isFlat = state.interestMethod === "flat";

  // ONE-SHOT DIRECT TAX CALCULATION ON OVERALL LOAN AMOUNT:
  // e.g. 100 Cr -> 22% = 22 Cr, 10% = 10 Cr, 4% = 4 Cr, Total = 36 Cr (36%)
  const incomeTaxAmt = state.loan * (state.incomeTaxRate / 100);
  const surchargeAmt = state.loan * (state.surchargeRate / 100);
  const cessAmt = state.loan * (state.cessRate / 100);
  const totalTax = incomeTaxAmt + surchargeAmt + cessAmt;
  const totalTaxPct = state.incomeTaxRate + state.surchargeRate + state.cessRate;

  // Loan Summary card on Page 2
  document.getElementById("tax-totalLoan").textContent = formatINR(state.loan);
  document.getElementById("tax-method").textContent = isFlat
    ? "Flat Interest"
    : "Reducing Balance";
  document.getElementById("tax-commLabel").textContent = state.upfrontCommission
    ? `Upfront Commission (${state.commissionPct.toFixed(2)}%)`
    : "Upfront Commission";
  document.getElementById("tax-commission").textContent = state.upfrontCommission
    ? formatINR(r.commissionAmt)
    : "Not Deducted";
  document.getElementById("tax-receivable").textContent = formatINR(
    r.receivable,
  );
  document.getElementById("tax-monthlyIntLabel").textContent = isFlat
    ? "Monthly Interest (Flat)"
    : "First Month Interest";
  document.getElementById("tax-monthlyInt").textContent =
    `${formatINR(r.firstMonthInterest)} / mo`;
  document.getElementById("tax-totalInt").textContent = formatINR(
    r.totalInterest,
  );
  document.getElementById("tax-totalRepay").textContent = formatINR(
    r.totalRepayment,
  );
  document.getElementById("tax-term").textContent = yearsLabel(state.tenure);
  document.getElementById("tax-commNote").textContent = state.upfrontCommission
    ? "Commission is deducted upfront from the amount received."
    : "Upfront commission deduction is disabled; full loan amount disbursed.";

  // Tax Estimate card on Page 2
  const incTaxLabel = document.getElementById("tax-incomeTaxLabel");
  if (incTaxLabel) {
    incTaxLabel.textContent = `Income tax (${state.incomeTaxRate.toFixed(1).replace(/\.0$/, "")}%)`;
  }
  const surLabel = document.getElementById("tax-surchargeLabel");
  if (surLabel) {
    surLabel.textContent = `Surcharge (${state.surchargeRate.toFixed(1).replace(/\.0$/, "")}%)`;
  }
  const cessLabel = document.getElementById("tax-cessLabel");
  if (cessLabel) {
    cessLabel.textContent = `Health & Education Cess (${state.cessRate.toFixed(1).replace(/\.0$/, "")}%)`;
  }

  document.getElementById("tax-incomeTax").textContent =
    formatINR(incomeTaxAmt);
  document.getElementById("tax-surcharge").textContent =
    formatINR(surchargeAmt);
  document.getElementById("tax-cess").textContent = formatINR(cessAmt);
  document.getElementById("tax-totalTax").textContent = formatINR(totalTax);
  document.getElementById("tax-taxNote").textContent =
    `Total ${totalTaxPct.toFixed(1).replace(/\.0$/, "")}% one-shot tax on loan amount of ${formatINR(state.loan)}.`;

  updateScheduleSection(r);
}

function getSummaryRows(r) {
  const isFlat = state.interestMethod === "flat";
  return [
    ["Principal Amount (INR)", formatINR2(state.loan)],
    ["Annual Interest Rate", `${state.interestRate.toFixed(2)}% per annum`],
    ["Monthly Interest Rate", `${r.monthlyRatePct.toFixed(7)}%`],
    ["Monthly Principal (INR)", formatINR2(r.monthlyPrincipal)],
    [
      isFlat ? "Monthly Interest (INR)" : "First Month Interest (INR)",
      formatINR2(r.firstMonthInterest),
    ],
    ["Total Interest (INR)", formatINR2(r.totalInterest)],
    ["Total Repayment (INR)", formatINR2(r.totalRepayment)],
    [
      "Calculation Method",
      isFlat
        ? "Flat interest; equal principal"
        : "Reducing balance; equal principal",
    ],
    [
      `Upfront Commission (${state.commissionPct.toFixed(2)}%)`,
      state.upfrontCommission
        ? `Deducted upfront (${formatINR2(r.commissionAmt)})`
        : "Not included in upfront deduction",
    ],
    ["Borrower Receivable (INR)", formatINR2(r.receivable)],
  ];
}

function updateScheduleSection(r) {
  const termStr = yearsLabel(state.tenure);
  const titleText = `${croreTitleText(state.loan)} LOAN – REPAYMENT SUMMARY`;

  // Page 3 header titles
  document.getElementById("sched-reportTitle").textContent = titleText;
  document.getElementById("sched-reportSub").textContent =
    `Complete month-by-month repayment schedule for the selected ${termStr} interest period`;
  document.getElementById("sched-tenureColHeader").textContent = termStr;
  document.getElementById("sched-tableTitle").textContent =
    `${state.tenure}-YEAR MONTHLY REPAYMENT SCHEDULE (${r.months} MONTHS)`;
  document.getElementById("sched-countPill").textContent =
    `${r.months} Monthly Installments`;

  // Page 2 teaser title
  const p2TeaserTitle = document.getElementById("p2-teaser-title");
  if (p2TeaserTitle) p2TeaserTitle.textContent = titleText;

  // Populate Summary Table on Page 3
  const summaryRows = getSummaryRows(r);
  const summaryBody = document.getElementById("sched-summaryBody");
  summaryBody.innerHTML = summaryRows
    .map(
      ([label, val]) =>
        `<tr><td>${label}</td><td class="num-col">${val}</td></tr>`,
    )
    .join("");

  // Populate Monthly Table on Page 3
  const monthlyBody = document.getElementById("sched-monthlyBody");
  monthlyBody.innerHTML = r.schedule
    .map(
      (row) => `<tr>
        <td class="month-col">${row.month}</td>
        <td class="num-col">${formatINR2(row.openingPrincipal)}</td>
        <td class="num-col">${formatINR2(row.principalPaid)}</td>
        <td class="num-col">${formatINR2(row.interest)}</td>
        <td class="num-col">${formatINR2(row.totalPayment)}</td>
        <td class="num-col">${formatINR2(row.closingPrincipal)}</td>
      </tr>`,
    )
    .join("");

  // Populate TOTAL footer row
  const monthlyFoot = document.getElementById("sched-monthlyFoot");
  monthlyFoot.innerHTML = `<tr>
    <td class="month-col">TOTAL</td>
    <td class="num-col"></td>
    <td class="num-col">${formatINR2(r.totalPrincipalPaid)}</td>
    <td class="num-col">${formatINR2(r.totalInterest)}</td>
    <td class="num-col">${formatINR2(r.totalRepayment)}</td>
    <td class="num-col">${formatINR2(0)}</td>
  </tr>`;
}

// ─── PURE-JS VECTOR PDF GENERATOR ───
function pdfEscape(str) {
  return String(str)
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function measureHelvetica(text, fontSize, isBold = false) {
  const s = String(text);
  let w = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === " " || ch === "." || ch === "," || ch === ":" || ch === ";") {
      w += 0.278;
    } else if (ch === "I" || ch === "i" || ch === "l" || ch === "t") {
      w += 0.278;
    } else if (ch === "-" || ch === "(" || ch === ")" || ch === "/") {
      w += 0.333;
    } else if (ch >= "0" && ch <= "9") {
      w += 0.556;
    } else if (ch === "%") {
      w += 0.889;
    } else if (ch === "W" || ch === "M") {
      w += 0.889;
    } else if (ch >= "A" && ch <= "Z") {
      w += 0.695;
    } else {
      w += 0.52;
    }
  }
  return w * fontSize * (isBold ? 1.04 : 1.0);
}

function downloadRepaymentPDF() {
  const r = calculate();
  const isFlat = state.interestMethod === "flat";
  const pageW = 595.28;
  const pageH = 841.89;
  const marginX = 34;
  const contentW = pageW - marginX * 2;
  const bottomLimit = 44;

  const pages = [];
  let cmds = [];
  let y = pageH - 40;

  function drawRect(x, topY, w, h, fillRgb, strokeRgb) {
    const botY = topY - h;
    if (fillRgb) {
      cmds.push(
        `${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${x.toFixed(2)} ${botY.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`,
      );
    }
    if (strokeRgb) {
      cmds.push(
        `0.55 w ${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG ${x.toFixed(2)} ${botY.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`,
      );
    }
  }

  function drawText(text, x, baseY, size, bold, rgb) {
    const font = bold ? "/F2" : "/F1";
    cmds.push(
      `BT ${font} ${size.toFixed(2)} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x.toFixed(2)} ${baseY.toFixed(2)} Td (${pdfEscape(text)}) Tj ET`,
    );
  }

  function drawCenteredText(text, centerX, baseY, size, bold, rgb) {
    const tw = measureHelvetica(text, size, bold);
    drawText(text, centerX - tw / 2, baseY, size, bold, rgb);
  }

  function drawRightText(text, rightX, baseY, size, bold, rgb) {
    const tw = measureHelvetica(text, size, bold);
    drawText(text, rightX - tw, baseY, size, bold, rgb);
  }

  function finalizePage(pageNum) {
    drawRightText(`Page ${pageNum}`, pageW - marginX, 24, 8, false, [
      0.42, 0.46, 0.52,
    ]);
    pages.push(cmds.join("\n"));
    cmds = [];
    y = pageH - 40;
  }

  const navy = [0.086, 0.227, 0.361];
  const darkNavy = [0.059, 0.141, 0.259];
  const white = [1, 1, 1];
  const textDark = [0.08, 0.1, 0.14];
  const stripe = [0.933, 0.957, 0.98];
  const totalBg = [0.863, 0.906, 0.953];
  const borderCol = [0.78, 0.82, 0.88];

  // Page 1 Title Header
  drawCenteredText(
    "JENSI ATOZ SOLUTIONS PRIVATE LIMITED",
    pageW / 2,
    y,
    15,
    true,
    darkNavy,
  );
  y -= 18;
  drawCenteredText(
    `${croreTitleText(state.loan)} LOAN - REPAYMENT SUMMARY`,
    pageW / 2,
    y,
    11.5,
    true,
    navy,
  );
  y -= 16;

  // Summary Table
  const sumCol1W = 240;
  const sumCol2W = contentW - sumCol1W;
  const sumHeaderH = 22;
  drawRect(marginX, y, sumCol1W, sumHeaderH, navy, navy);
  drawRect(marginX + sumCol1W, y, sumCol2W, sumHeaderH, navy, navy);
  drawText("Description", marginX + 10, y - 14.5, 9, true, white);
  drawRightText(
    yearsLabel(state.tenure),
    marginX + contentW - 10,
    y - 14.5,
    9,
    true,
    white,
  );
  y -= sumHeaderH;

  const pdfSummaryRows = [
    ["Principal Amount (INR)", formatPdfINR(state.loan)],
    ["Annual Interest Rate", `${state.interestRate.toFixed(2)}% per annum`],
    ["Monthly Interest Rate", `${r.monthlyRatePct.toFixed(7)}%`],
    ["Monthly Principal (INR)", formatPdfINR(r.monthlyPrincipal)],
    [
      isFlat ? "Monthly Interest (INR)" : "First Month Interest (INR)",
      formatPdfINR(r.firstMonthInterest),
    ],
    ["Total Interest (INR)", formatPdfINR(r.totalInterest)],
    ["Total Repayment (INR)", formatPdfINR(r.totalRepayment)],
    [
      "Calculation Method",
      isFlat
        ? "Flat interest; equal principal"
        : "Reducing balance; equal principal",
    ],
    [
      `Upfront Commission (${state.commissionPct.toFixed(2)}%)`,
      state.upfrontCommission
        ? `Deducted (${formatPdfINR(r.commissionAmt)})`
        : "Not included in upfront deduction",
    ],
    ["Borrower Receivable (INR)", formatPdfINR(r.receivable)],
  ];

  const sumRowH = 18;
  pdfSummaryRows.forEach(([label, val], idx) => {
    const fill = idx % 2 === 1 ? stripe : white;
    drawRect(marginX, y, sumCol1W, sumRowH, fill, borderCol);
    drawRect(marginX + sumCol1W, y, sumCol2W, sumRowH, fill, borderCol);
    drawText(label, marginX + 10, y - 12.5, 8.2, false, textDark);
    drawRightText(
      val,
      marginX + contentW - 10,
      y - 12.5,
      8.2,
      idx === 9,
      textDark,
    );
    y -= sumRowH;
  });

  y -= 24;
  drawCenteredText(
    `${state.tenure}-YEAR MONTHLY REPAYMENT SCHEDULE (${r.months} MONTHS)`,
    pageW / 2,
    y,
    10.5,
    true,
    navy,
  );
  y -= 12;

  // Monthly Schedule Columns
  const cols = [
    { h1: "Month", h2: "", w: 36, align: "center" },
    { h1: "Opening Principal", h2: "(INR)", w: 101, align: "right" },
    { h1: "Principal Paid", h2: "(INR)", w: 94, align: "right" },
    { h1: "Interest", h2: "(INR)", w: 88, align: "right" },
    { h1: "Total Monthly Payment", h2: "(INR)", w: 106, align: "right" },
    { h1: "Closing Principal", h2: "(INR)", w: 102.28, align: "right" },
  ];

  function drawScheduleHeader() {
    const hdrH = 26;
    let cx = marginX;
    cols.forEach((c) => {
      drawRect(cx, y, c.w, hdrH, navy, navy);
      if (c.h2) {
        drawCenteredText(c.h1, cx + c.w / 2, y - 10.5, 7.6, true, white);
        drawCenteredText(c.h2, cx + c.w / 2, y - 20.5, 7.4, true, white);
      } else {
        drawCenteredText(c.h1, cx + c.w / 2, y - 15.5, 7.8, true, white);
      }
      cx += c.w;
    });
    y -= hdrH;
  }

  drawScheduleHeader();

  const rowH = 15.5;
  r.schedule.forEach((row, idx) => {
    if (y - rowH < bottomLimit) {
      finalizePage(pages.length + 1);
      drawScheduleHeader();
    }

    const fill = idx % 2 === 1 ? stripe : white;
    const vals = [
      String(row.month),
      formatPdfINR(row.openingPrincipal),
      formatPdfINR(row.principalPaid),
      formatPdfINR(row.interest),
      formatPdfINR(row.totalPayment),
      formatPdfINR(row.closingPrincipal),
    ];

    let cx = marginX;
    cols.forEach((c, ci) => {
      drawRect(cx, y, c.w, rowH, fill, borderCol);
      const val = vals[ci];
      let fSize = 7.2;
      while (measureHelvetica(val, fSize, false) > c.w - 8 && fSize > 5.4) {
        fSize -= 0.3;
      }
      if (c.align === "center") {
        drawCenteredText(val, cx + c.w / 2, y - 10.8, fSize, false, textDark);
      } else {
        drawRightText(val, cx + c.w - 5, y - 10.8, fSize, false, textDark);
      }
      cx += c.w;
    });
    y -= rowH;
  });

  // TOTAL Row
  if (y - rowH < bottomLimit) {
    finalizePage(pages.length + 1);
    drawScheduleHeader();
  }
  const totalVals = [
    "TOTAL",
    "",
    formatPdfINR(r.totalPrincipalPaid),
    formatPdfINR(r.totalInterest),
    formatPdfINR(r.totalRepayment),
    formatPdfINR(0),
  ];
  let cx = marginX;
  cols.forEach((c, ci) => {
    drawRect(cx, y, c.w, rowH + 2, totalBg, navy);
    const val = totalVals[ci];
    if (val) {
      let fSize = 7.2;
      while (measureHelvetica(val, fSize, true) > c.w - 8 && fSize > 5.4) {
        fSize -= 0.3;
      }
      if (c.align === "center") {
        drawCenteredText(val, cx + c.w / 2, y - 11.5, fSize, true, darkNavy);
      } else {
        drawRightText(val, cx + c.w - 5, y - 11.5, fSize, true, darkNavy);
      }
    }
    cx += c.w;
  });

  finalizePage(pages.length + 1);

  // Assemble PDF
  const objects = [];
  const pageObjIds = [];
  let nextId = 5;
  pages.forEach(() => {
    pageObjIds.push({ pageId: nextId, contentId: nextId + 1 });
    nextId += 2;
  });

  objects[1] = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  const kids = pageObjIds.map((p) => `${p.pageId} 0 R`).join(" ");
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>\nendobj\n`;
  objects[3] = `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`;
  objects[4] = `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`;

  pages.forEach((stream, i) => {
    const { pageId, contentId } = pageObjIds[i];
    objects[pageId] =
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`;
    objects[contentId] =
      `${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`;
  });

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let id = 1; id < nextId; id++) {
    offsets[id] = pdf.length;
    pdf += objects[id];
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${nextId}\n`;
  pdf += `0000000000 65535 f \n`;
  for (let id = 1; id < nextId; id++) {
    pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${nextId} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  const blob = new Blob([bytes], { type: "application/pdf" });
  triggerDownload(
    blob,
    `JENSI-ATOZ-Repayment-Schedule-${state.tenure}Y.pdf`,
  );
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ─── INIT ────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  setupListeners();
  updateCalcUI();
});
