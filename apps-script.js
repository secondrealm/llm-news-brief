/** LLM News Brief — reusable Apps Script template.
 * Set the account and folder IDs before running setupAutomation.
 * Schedule: approximate 07:50 and 18:50 in the configured time zone.
 * The editorial task must use the same edition names and approval marker.
 */
const CONFIG = {
  ACCOUNT: "YOUR_DEDICATED_GMAIL_ADDRESS",
  TIMEZONE: "America/New_York",
  RESEARCH_FOLDER: "YOUR_RESEARCH_FOLDER_ID",
  APPROVED_FOLDER: "YOUR_APPROVED_FOLDER_ID",
  CLEANUP_DELAY: 60 * 60 * 1000,
  INITIAL_LOOKBACK: 24 * 60 * 60 * 1000,
  MORNING_EXPORT_MINUTE: 7 * 60 + 50,
  EVENING_EXPORT_MINUTE: 18 * 60 + 50,
  EXPORT_WINDOW_MINUTES: 70,
  APPROVAL_PREFIX: "Approved by LLM News Brief — Editor | ",
  EXPORT_TYPE: "llm-news-brief-research"
};

// INSTALL AUTOMATION
function setupAutomation() {
  verifyAccount();
  // Validate folder access before installing the trigger.
  DriveApp.getFolderById(CONFIG.RESEARCH_FOLDER);
  DriveApp.getFolderById(CONFIG.APPROVED_FOLDER);
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === "runAutomation")
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("runAutomation")
    .timeBased()
    .everyMinutes(5)
    .create();
  console.log("SUCCESS: Automation installed.");
}

// MAIN CONTROLLER
function runAutomation() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    verifyAccount();
    try {
      cleanupResearch();
    } catch (error) {
      console.error("Cleanup failed: " + error.message);
    }
    const now = new Date();
    const date = Utilities.formatDate(now, CONFIG.TIMEZONE, "yyyy-MM-dd");
    const hour = Number(Utilities.formatDate(now, CONFIG.TIMEZONE, "HH"));
    const minute = Number(Utilities.formatDate(now, CONFIG.TIMEZONE, "mm"));
    const time = hour * 60 + minute;
    let edition = null;
    if (time >= CONFIG.MORNING_EXPORT_MINUTE &&
        time < CONFIG.MORNING_EXPORT_MINUTE + CONFIG.EXPORT_WINDOW_MINUTES) {
      edition = date + "-morning";
    }
    if (time >= CONFIG.EVENING_EXPORT_MINUTE &&
        time < CONFIG.EVENING_EXPORT_MINUTE + CONFIG.EXPORT_WINDOW_MINUTES) {
      edition = date + "-evening";
    }
    if (!edition) return;
    const props = PropertiesService.getScriptProperties();
    if (props.getProperty("LAST_EDITION") === edition) return;
    exportEmailResearch(edition);
  } finally {
    lock.releaseLock();
  }
}

// EXPORT NEW EMAILS
function exportEmailResearch(edition) {
  if (typeof edition !== "string" ||
      !/^\d{4}-\d{2}-\d{2}-(morning|evening)$/.test(edition)) {
    throw new Error("Do not run this function directly. Run setupAutomation.");
  }
  verifyAccount();
  const props = PropertiesService.getScriptProperties();
  const research = DriveApp.getFolderById(CONFIG.RESEARCH_FOLDER);
  const end = Date.now();
  let start = Number(props.getProperty("LAST_SUCCESSFUL_EXPORT")) ||
    end - CONFIG.INITIAL_LOOKBACK;
  const pending = getResearchExports();
  // Include research from previous unsuccessful editions.
  pending.forEach(item => { start = Math.min(start, item.meta.start); });
  const filename = "Research - " + edition + ".txt";
  const existing = research.getFilesByName(filename);
  // Recover from an interrupted execution.
  if (existing.hasNext()) {
    const file = existing.next();
    const meta = readExportMetadata(file);
    if (!meta || existing.hasNext()) {
      throw new Error("Unexpected existing research file.");
    }
    props.setProperties({
      LAST_EDITION: edition,
      LAST_SUCCESSFUL_EXPORT: String(meta.end)
    });
    console.log("Research export already exists.");
    return;
  }
  const query = "after:" + (Math.floor(start / 1000) - 1) +
    " before:" + (Math.ceil(end / 1000) + 1);
  const messages = [];
  const seen = new Set();
  let offset = 0;
  while (true) {
    const threads = GmailApp.search(query, offset, 100);
    threads.forEach(thread => {
      thread.getMessages().forEach(message => {
        const timestamp = message.getDate().getTime();
        const id = message.getId();
        if (timestamp < start || timestamp >= end) return;
        if (seen.has(id)) return;
        if (excludeMessage(message)) return;
        seen.add(id);
        messages.push({
          timestamp: timestamp,
          text: [
            "Subject: " + message.getSubject(),
            "From: " + message.getFrom(),
            "Date: " + message.getDate().toISOString(),
            "Thread: " + thread.getPermalink(),
            "",
            message.getPlainBody(),
            "",
            "------------------------------",
            ""
          ].join("\n")
        });
      });
    });
    if (threads.length < 100) break;
    offset += threads.length;
  }
  messages.sort((a, b) => a.timestamp - b.timestamp);
  const content = [
    "LLM NEWS BRIEF RESEARCH EXPORT",
    "Edition: " + edition,
    "From: " + new Date(start).toISOString(),
    "Through: " + new Date(end).toISOString(),
    "Messages: " + messages.length,
    "",
    ...messages.map(message => message.text)
  ].join("\n");
  const file = research.createFile(filename, content, MimeType.PLAIN_TEXT);
  if (file.getBlob().getDataAsString("UTF-8") !== content) {
    file.setTrashed(true);
    throw new Error("Research export verification failed.");
  }
  file.setDescription(JSON.stringify({
    type: CONFIG.EXPORT_TYPE,
    edition: edition,
    start: start,
    end: end,
    messages: messages.length
  }));
  // Advance checkpoint only after successful export.
  props.setProperties({
    LAST_SUCCESSFUL_EXPORT: String(end),
    LAST_EDITION: edition
  });
  console.log("Edition: " + edition);
  console.log("Messages exported: " + messages.length);
  console.log("Research file: " + file.getUrl());
  console.log("SUCCESS: Research exported.");
}

// FILTER UNRELATED EMAILS — customize for your publication.
// Prefer a dedicated research-only mailbox. This is not a complete privacy filter.
function excludeMessage(message) {
  const subject = message.getSubject().toLowerCase();
  const sender = message.getFrom().toLowerCase();
  if (sender.includes("@accounts.google.com")) return true;
  if (sender.includes("@google.com") &&
      /security alert|sign-in alert|verification code/.test(subject)) {
    return true;
  }
  return subject === "llm news brief test";
}

// AUTOMATIC CLEANUP
function cleanupResearch() {
  verifyAccount();
  const approved = DriveApp.getFolderById(CONFIG.APPROVED_FOLDER);
  const now = Date.now();
  const pending = getResearchExports();
  pending.forEach(item => {
    if (item.file.isTrashed()) return;
    const age = now - item.file.getDateCreated().getTime();
    if (age < CONFIG.CLEANUP_DELAY) return;
    if (!hasApprovedBrief(approved, item)) return;
    // Also clear older exports whose research was carried forward.
    pending.forEach(older => {
      if (older.file.isTrashed()) return;
      const olderAge = now - older.file.getDateCreated().getTime();
      if (olderAge >= CONFIG.CLEANUP_DELAY &&
          older.meta.start >= item.meta.start &&
          older.meta.end <= item.meta.end) {
        older.file.setTrashed(true);
        console.log("Research moved to Trash: " + older.file.getName());
      }
    });
  });
}

// VERIFY APPROVED DOCUMENT
function hasApprovedBrief(folder, item) {
  const files = folder.getFilesByName(item.meta.edition);
  while (files.hasNext()) {
    const file = files.next();
    if (file.isTrashed()) continue;
    if (file.getMimeType() !== MimeType.GOOGLE_DOCS) continue;
    if (file.getDateCreated().getTime() < item.file.getDateCreated().getTime()) continue;
    try {
      const doc = DocumentApp.openById(file.getId());
      const body = doc.getBody().getText();
      const begin = body.indexOf("BEGIN MARKDOWN");
      const end = body.indexOf("END MARKDOWN");
      if (body.includes("Edition: " + item.meta.edition) &&
          body.includes(CONFIG.APPROVAL_PREFIX + file.getId() + " |") &&
          begin !== -1 && end > begin &&
          body.substring(begin + 14, end).trim().length > 0) {
        return true;
      }
    } catch (error) {
      console.error("Brief verification failed: " + error.message);
    }
  }
  return false;
}

// RESEARCH FILE MANAGEMENT
function getResearchExports() {
  const folder = DriveApp.getFolderById(CONFIG.RESEARCH_FOLDER);
  const files = folder.getFiles();
  const exports = [];
  while (files.hasNext()) {
    const file = files.next();
    if (file.isTrashed()) continue;
    const meta = readExportMetadata(file);
    if (meta) exports.push({ file: file, meta: meta });
  }
  return exports;
}

function readExportMetadata(file) {
  try {
    const meta = JSON.parse(file.getDescription());
    if (meta && meta.type === CONFIG.EXPORT_TYPE &&
        typeof meta.edition === "string" &&
        Number.isFinite(meta.start) && Number.isFinite(meta.end)) {
      return meta;
    }
  } catch (error) {
    // Ignore unmanaged research files.
  }
  return null;
}

// ACCOUNT VERIFICATION
function verifyAccount() {
  const account = Session.getEffectiveUser().getEmail();
  if (account !== CONFIG.ACCOUNT) {
    throw new Error("Incorrect Google account: " + account);
  }
}
