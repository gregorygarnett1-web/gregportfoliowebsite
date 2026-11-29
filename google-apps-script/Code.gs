// Google Apps Script endpoint for the Greg Garnett portfolio contact form.
// Paste this into a Google Apps Script project and set SPREADSHEET_ID below.

const SPREADSHEET_ID = "1hSMZaLzWISv7YCpulGaSi4SsNwo7CIntFJVbJqjK9sI";
const SHEET_NAME = "Contact submissions";
const HEADERS = [
  "Submitted at",
  "Name",
  "Email",
  "Business or organization",
  "Website URL",
  "Service needed",
  "Estimated budget",
  "Desired timeline",
  "Project details"
];

// Run once from the Apps Script editor to authorize access and create the tab.
function setupSheet() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet.getName();
}

// Open the deployed /exec URL in a browser to confirm the web app can access
// the configured spreadsheet. This does not submit a row.
function doGet() {
  try {
    const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
    return json_({ ok: true, spreadsheet: spreadsheet.getName(), sheet: SHEET_NAME });
  } catch (error) {
    console.error(error);
    return json_({ ok: false, error: "The web app cannot access the configured spreadsheet." });
  }
}

function doPost(e) {
  try {
    const data = readFormData_(e);
    const name = clean_(data.name, 150);
    const email = clean_(data.email, 254);
    const details = clean_(data.details, 10000);

    if (!name || !email || !details || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json_({ ok: false, error: "Please provide a valid name, email, and project description." });
    }

    const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      if (sheet.getLastRow() === 0) {
        sheet.appendRow(HEADERS);
        sheet.setFrozenRows(1);
      }
      sheet.appendRow([
        new Date(),
        safeCell_(name),
        safeCell_(email),
        safeCell_(clean_(data.business, 200)),
        safeCell_(clean_(data.website, 500)),
        safeCell_(clean_(data.service, 200)),
        safeCell_(clean_(data.budget, 100)),
        safeCell_(clean_(data.timeline, 300)),
        safeCell_(details)
      ]);
    } finally {
      lock.releaseLock();
    }

    return json_({ ok: true });
  } catch (error) {
    console.error(error);
    return json_({ ok: false, error: "The submission could not be saved." });
  }
}

function readFormData_(e) {
  if (e && e.parameter && Object.keys(e.parameter).length) return e.parameter;
  const body = e && e.postData && e.postData.contents;
  if (!body) return {};
  return body.split("&").reduce((data, pair) => {
    const separator = pair.indexOf("=");
    const key = separator < 0 ? pair : pair.slice(0, separator);
    const value = separator < 0 ? "" : pair.slice(separator + 1);
    try {
      data[decodeURIComponent(key.replace(/\+/g, " "))] = decodeURIComponent(value.replace(/\+/g, " "));
    } catch (error) {
      // Ignore malformed fields; required-field validation will reject missing values.
    }
    return data;
  }, {});
}

function clean_(value, maxLength) {
  return String(value || "").trim().slice(0, maxLength);
}

// Prevent submitted values from being interpreted as spreadsheet formulas.
function safeCell_(value) {
  return /^[=+@-]/.test(value) ? "'" + value : value;
}

function json_(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
