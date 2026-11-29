(() => {
  "use strict";

  const NEVER_REVISED_DAYS = 365;
  const MIN_INTERVAL_DAYS = 4;
  const MAX_INTERVAL_DAYS = 14;

  const el = (id) => document.getElementById(id);
  let subjects = null;
  let currentPick = null;
  let currentFileName = "subjects.json";
  let hasUnsavedChanges = false;

  function applyTheme(theme) {
    const dark = theme === "dark";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    const toggle = el("theme-toggle");
    if (toggle) {
      toggle.setAttribute("aria-pressed", String(dark));
      toggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      toggle.querySelector(".theme-icon").textContent = dark ? "☀" : "☾";
      toggle.querySelector(".theme-label").textContent = dark ? "Light mode" : "Dark mode";
    }
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = dark ? "#111827" : "#f5f7fb";
  }

  function initialiseTheme() {
    let savedTheme = "light";
    try {
      savedTheme = localStorage.getItem("subject-picker-theme") || "light";
    } catch (_) {
      // Theme still works for this visit if browser storage is unavailable.
    }
    applyTheme(savedTheme);
    el("theme-toggle").addEventListener("click", () => {
      const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      applyTheme(nextTheme);
      try {
        localStorage.setItem("subject-picker-theme", nextTheme);
      } catch (_) {
        // Do not interrupt the theme toggle if storage is unavailable.
      }
    });
  }

  function showNotice(message, type = "info") {
    const notice = el("notice");
    notice.textContent = message;
    notice.className = "notice " + type;
    notice.hidden = false;
  }

  function hideNotice() {
    el("notice").hidden = true;
  }

  function setDirty(value) {
    hasUnsavedChanges = value;
    el("unsaved-indicator").hidden = !value;
  }

  function isValidTimestamp(value) {
    return value === null || value === undefined || value === 0 ||
      (typeof value === "number" && Number.isFinite(value) && value >= 0);
  }

  function isValidSubjectData(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) return false;
    const entries = Object.entries(data);
    if (entries.length === 0) return false;

    return entries.every(([name, subject]) => {
      if (!name.trim() || !subject || typeof subject !== "object" || Array.isArray(subject)) return false;
      if (!Number.isFinite(Number(subject.current_grade)) || !Number.isFinite(Number(subject.target_grade))) return false;
      if (!Number.isFinite(Number(subject.difficulty)) || Number(subject.difficulty) < 1 || Number(subject.difficulty) > 10) return false;
      if (!Array.isArray(subject.revision_platforms ?? [])) return false;
      if (!isValidTimestamp(subject.last_revised)) return false;

      if (subject.topics === null || subject.topics === undefined) return true;
      if (typeof subject.topics !== "object" || Array.isArray(subject.topics)) return false;

      return Object.entries(subject.topics).every(([topicName, topic]) => {
        return topicName.trim() && topic && typeof topic === "object" &&
          Number.isFinite(Number(topic.difficulty)) && Number(topic.difficulty) >= 1 &&
          Number(topic.difficulty) <= 10 && isValidTimestamp(topic.last_revised);
      });
    });
  }

  function idealIntervalDays(difficulty) {
    return MIN_INTERVAL_DAYS +
      (MAX_INTERVAL_DAYS - MIN_INTERVAL_DAYS) * (10 - difficulty) / 9;
  }

  function elapsedDays(timestamp, now) {
    if (!timestamp) return NEVER_REVISED_DAYS;
    return (now - Number(timestamp)) / 86400;
  }

  function formatDate(timestamp) {
    if (!timestamp) return "Never";
    const date = new Date(Number(timestamp) * 1000);
    if (Number.isNaN(date.getTime())) return "Unknown";
    return new Intl.DateTimeFormat(undefined, {
      day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
    }).format(date);
  }

  function getTrackedItems(data) {
    const now = Date.now() / 1000;
    const items = [];

    Object.entries(data).forEach(([subjectName, subject]) => {
      const gradeTerm = 2 * (Number(subject.current_grade) - Number(subject.target_grade));
      const resources = Array.isArray(subject.revision_platforms) ? subject.revision_platforms : [];

      if (subject.topics === null || subject.topics === undefined) {
        const difficulty = Number(subject.difficulty);
        const ratio = elapsedDays(subject.last_revised, now) / idealIntervalDays(difficulty);
        items.push({
          subjectName, topicName: null, difficulty,
          lastRevised: subject.last_revised || 0,
          currentGrade: subject.current_grade, targetGrade: subject.target_grade,
          resources, score: ratio * ratio + gradeTerm
        });
        return;
      }

      Object.entries(subject.topics).forEach(([topicName, topic]) => {
        const difficulty = Number(topic.difficulty);
        const ratio = elapsedDays(topic.last_revised, now) / idealIntervalDays(difficulty);
        items.push({
          subjectName, topicName, difficulty,
          lastRevised: topic.last_revised || 0,
          currentGrade: subject.current_grade, targetGrade: subject.target_grade,
          resources, score: ratio * ratio + gradeTerm
        });
      });
    });

    return items.sort((a, b) => b.score - a.score);
  }

  function createResourceItem(text) {
    const item = document.createElement("li");
    const value = String(text || "").trim();
    const cleanValue = value.replace(/\*{1,3}/g, "");

    if (!cleanValue) return item;
    if (/^file:\/\//i.test(cleanValue)) {
      item.textContent = "Local file resource (only available on the original computer)";
      return item;
    }

    const namedLink = cleanValue.match(/^(.*?):\s*(https?:\/\/\S+)$/i);
    const rawLink = cleanValue.match(/^(https?:\/\/\S+)$/i);
    const urlText = namedLink ? namedLink[2] : (rawLink ? rawLink[1] : null);
    const label = namedLink ? namedLink[1].trim() : (rawLink ? rawLink[1] : cleanValue);

    if (urlText) {
      try {
        const url = new URL(urlText);
        if (url.protocol === "http:" || url.protocol === "https:") {
          const link = document.createElement("a");
          link.href = url.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = label || url.hostname;
          item.appendChild(link);
          return item;
        }
      } catch (_) {
        // Display malformed URLs as plain text instead of making them clickable.
      }
    }

    item.textContent = cleanValue;
    return item;
  }

  function renderResources(resources) {
    const list = el("resources");
    list.replaceChildren();
    const usable = Array.isArray(resources) ? resources.filter((value) => String(value).trim()) : [];
    usable.forEach((resource) => list.appendChild(createResourceItem(resource)));
    el("empty-resources").hidden = usable.length > 0;
    list.hidden = usable.length === 0;
  }

  function renderTrackedList(items) {
    const list = el("subjects-list");
    list.replaceChildren();

    items.forEach((item) => {
      const row = document.createElement("div");
      row.className = "tracked-item";

      const nameBlock = document.createElement("div");
      nameBlock.className = "tracked-name";
      const name = document.createElement("strong");
      name.textContent = item.subjectName;
      const detail = document.createElement("span");
      detail.textContent = item.topicName || "Whole subject";
      nameBlock.append(name, detail);

      const meta = document.createElement("div");
      meta.className = "tracked-meta";
      const last = document.createElement("span");
      last.textContent = item.lastRevised ? formatDate(item.lastRevised) : "Never revised";
      const score = document.createElement("span");
      score.className = "tracked-score";
      score.textContent = item.score.toFixed(1);
      meta.append(last, score);
      row.append(nameBlock, meta);
      list.appendChild(row);
    });
  }

  function render() {
    if (!subjects) return;
    const items = getTrackedItems(subjects);
    currentPick = items[0] || null;

    if (!currentPick) {
      el("chosen-subject").textContent = "No subjects or topics found";
      el("mark-revised").disabled = true;
      return;
    }

    const pick = currentPick;
    el("subject-overline").textContent = pick.topicName ? "SUBJECT / TOPIC" : "SUBJECT";
    el("chosen-subject").textContent = pick.subjectName;
    el("chosen-topic").textContent = pick.topicName || "";
    el("chosen-topic").hidden = !pick.topicName;
    el("last-revised").textContent = formatDate(pick.lastRevised);
    el("difficulty").textContent = pick.difficulty + " / 10";
    el("grade-goal").textContent = pick.currentGrade + " → " + pick.targetGrade;
    el("priority-score").textContent = pick.score.toFixed(1);
    el("mark-revised").disabled = false;

    renderResources(pick.resources);
    const neverCount = items.filter((item) => !item.lastRevised).length;
    el("stat-count").textContent = String(items.length);
    el("stat-never").textContent = String(neverCount);
    el("stat-reviewed").textContent = String(items.length - neverCount);
    renderTrackedList(items);
  }

  async function handleFileSelection(file) {
    if (!file) return;
    if (hasUnsavedChanges && !window.confirm("You have revision changes that haven't been downloaded. Replace the current data anyway?")) {
      el("subjects-file").value = "";
      return;
    }

    try {
      const parsed = JSON.parse(await file.text());
      if (!isValidSubjectData(parsed)) {
        throw new Error("This file does not match the expected subjects.json format. Check the README for the required structure.");
      }

      subjects = parsed;
      currentFileName = file.name;
      el("loaded-file-name").textContent = currentFileName;
      el("upload-panel").hidden = true;
      el("app-content").hidden = false;
      setDirty(false);
      render();
      showNotice("Loaded " + currentFileName + " locally. The file has not been sent anywhere.", "success");
    } catch (error) {
      showNotice(error.message || "Could not read that JSON file.", "error");
    } finally {
      el("subjects-file").value = "";
    }
  }

  function markRevised() {
    if (!currentPick) return;
    const subject = subjects[currentPick.subjectName];
    const timestamp = Date.now() / 1000;

    if (currentPick.topicName === null) {
      subject.last_revised = timestamp;
    } else {
      subject.topics[currentPick.topicName].last_revised = timestamp;
    }

    const label = currentPick.subjectName + (currentPick.topicName ? " — " + currentPick.topicName : "");
    setDirty(true);
    render();
    showNotice("Marked " + label + " as revised in this session. Download the updated JSON to keep this date.", "success");
  }

  function downloadUpdatedJson() {
    if (!subjects) return;
    const blob = new Blob([JSON.stringify(subjects, null, 2) + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "subjects-updated.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setDirty(false);
    showNotice("Downloaded subjects-updated.json. Use this file next time to keep your revision dates.", "success");
  }

  function start() {
    initialiseTheme();
    el("subjects-file").addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0];
      if (file) handleFileSelection(file);
    });
    el("mark-revised").addEventListener("click", markRevised);
    el("refresh-pick").addEventListener("click", () => {
      hideNotice();
      render();
    });
    el("download-updated").addEventListener("click", downloadUpdatedJson);
    window.addEventListener("beforeunload", (event) => {
      if (hasUnsavedChanges) {
        event.preventDefault();
        event.returnValue = "";
      }
    });
  }

  start();
})();