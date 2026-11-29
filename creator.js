(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const subjects = {};
  let editingName = null;
  let platformDraft = [];
  let topicDraft = [];

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function showNotice(message, type = "info") {
    const notice = $("creator-notice");
    notice.textContent = message;
    notice.className = "notice " + type;
    notice.hidden = false;
  }

  function getMode() {
    return document.querySelector('input[name="tracking-mode"]:checked').value;
  }

  function updateMode() {
    $("topics-editor").hidden = getMode() !== "topics";
  }

  function renderPlatforms() {
    const list = $("platform-list");
    list.replaceChildren();
    platformDraft.forEach((value, index) => {
      const row = document.createElement("div");
      row.className = "dynamic-row";
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 300;
      input.placeholder = "e.g. Cognito: https://cognito.org";
      input.value = value;
      input.setAttribute("aria-label", "Revision platform " + (index + 1));
      input.addEventListener("input", () => { platformDraft[index] = input.value; });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "icon-button remove-button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", "Remove platform");
      remove.addEventListener("click", () => { platformDraft.splice(index, 1); renderPlatforms(); });
      row.append(input, remove);
      list.append(row);
    });
    if (!platformDraft.length) {
      const hint = document.createElement("p");
      hint.className = "empty-inline";
      hint.textContent = "No revision platforms added yet.";
      list.append(hint);
    }
  }

  function renderTopics() {
    const list = $("topic-list");
    list.replaceChildren();
    topicDraft.forEach((topic, index) => {
      const row = document.createElement("div");
      row.className = "topic-draft-row";
      const name = document.createElement("input");
      name.type = "text";
      name.maxLength = 80;
      name.placeholder = "Topic name";
      name.value = topic.name;
      name.setAttribute("aria-label", "Topic name");
      name.addEventListener("input", () => { topicDraft[index].name = name.value; });
      const difficulty = document.createElement("select");
      difficulty.setAttribute("aria-label", "Topic difficulty");
      for (let n = 1; n <= 10; n++) {
        const option = document.createElement("option");
        option.value = String(n);
        option.textContent = "Difficulty " + n;
        option.selected = Number(topic.difficulty) === n;
        difficulty.append(option);
      }
      difficulty.addEventListener("change", () => { topicDraft[index].difficulty = Number(difficulty.value); });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "icon-button remove-button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", "Remove topic");
      remove.addEventListener("click", () => { topicDraft.splice(index, 1); renderTopics(); });
      row.append(name, difficulty, remove);
      list.append(row);
    });
    if (!topicDraft.length) {
      const hint = document.createElement("p");
      hint.className = "empty-inline";
      hint.textContent = "Add at least one topic, or choose whole-subject tracking.";
      list.append(hint);
    }
  }

  function resetForm() {
    editingName = null;
    $("subject-form").reset();
    $("subject-difficulty-output").textContent = "5 / 10";
    $("editor-title").textContent = "Add a subject";
    $("save-subject").textContent = "+ Add subject";
    $("cancel-edit").hidden = true;
    platformDraft = [];
    topicDraft = [];
    renderPlatforms();
    renderTopics();
    updateMode();
  }

  function loadForEdit(name) {
    const subject = subjects[name];
    editingName = name;
    $("subject-name").value = name;
    $("current-grade").value = subject.current_grade;
    $("target-grade").value = subject.target_grade;
    $("subject-difficulty").value = subject.difficulty;
    $("subject-difficulty-output").textContent = subject.difficulty + " / 10";
    platformDraft = [...(subject.revision_platforms || [])];
    topicDraft = subject.topics ? Object.entries(subject.topics).map(([topicName, data]) => ({
      name: topicName, difficulty: data.difficulty, last_revised: data.last_revised ?? 0, original: { ...data }
    })) : [];
    document.querySelector('input[name="tracking-mode"][value="' + (subject.topics ? "topics" : "whole") + '"]').checked = true;
    $("editor-title").textContent = "Edit " + name;
    $("save-subject").textContent = "Save changes";
    $("cancel-edit").hidden = false;
    renderPlatforms();
    renderTopics();
    updateMode();
    $("subject-name").focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function moveSubject(name, direction) {
    const names = Object.keys(subjects);
    const index = names.indexOf(name);
    const target = index + direction;
    if (target < 0 || target >= names.length) return;
    const reordered = {};
    names.forEach((key, i) => {
      if (i === index) reordered[names[target]] = subjects[names[target]];
      else if (i === target) reordered[name] = subjects[name];
      else reordered[key] = subjects[key];
    });
    Object.keys(subjects).forEach((key) => delete subjects[key]);
    Object.assign(subjects, reordered);
    renderSubjects();
    renderPreview();
  }

  function renderSubjects() {
    const list = $("subject-list");
    list.replaceChildren();
    const names = Object.keys(subjects);
    $("subject-count").textContent = String(names.length);
    if (!names.length) {
      const empty = document.createElement("div");
      empty.className = "empty-subjects";
      empty.innerHTML = '<span aria-hidden="true">＋</span><strong>No subjects yet</strong><p>Add your first subject using the form above.</p>';
      list.append(empty);
      return;
    }
    names.forEach((name, index) => {
      const subject = subjects[name];
      const card = document.createElement("article");
      card.className = "subject-editor-item";
      const details = document.createElement("div");
      details.className = "subject-editor-details";
      const title = document.createElement("strong");
      title.textContent = name;
      const meta = document.createElement("span");
      const topicCount = subject.topics ? Object.keys(subject.topics).length + " topics" : "Whole subject";
      meta.textContent = "Grade " + subject.current_grade + " → " + subject.target_grade + " · Difficulty " + subject.difficulty + "/10 · " + topicCount;
      details.append(title, meta);
      const actions = document.createElement("div");
      actions.className = "subject-item-actions";
      const makeButton = (label, className, action, disabled = false) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = className;
        button.textContent = label;
        button.disabled = disabled;
        button.addEventListener("click", action);
        return button;
      };
      actions.append(
        makeButton("↑", "icon-button", () => moveSubject(name, -1), index === 0),
        makeButton("↓", "icon-button", () => moveSubject(name, 1), index === names.length - 1),
        makeButton("Edit", "small-action", () => loadForEdit(name)),
        makeButton("Delete", "small-action danger-action", () => {
          if (!window.confirm('Delete "' + name + '" from your subjects?')) return;
          delete subjects[name];
          if (editingName === name) resetForm();
          renderSubjects();
          renderPreview();
          showNotice(name + " deleted.", "success");
        })
      );
      card.append(details, actions);
      list.append(card);
    });
  }

  function renderPreview() {
    const preview = $("json-preview");
    preview.textContent = JSON.stringify(subjects, null, 2);
    const count = Object.keys(subjects).length;
    $("json-status").textContent = count ? count + " subject" + (count === 1 ? "" : "s") + " · Valid JSON" : "Waiting for subjects";
    $("json-status").classList.toggle("is-valid", count > 0);
    $("download-json").disabled = count === 0;
  }

  function saveSubject(event) {
    event.preventDefault();
    const name = $("subject-name").value.trim();
    if (!name) return showNotice("Enter a subject name.", "error");
    if (Object.prototype.hasOwnProperty.call(subjects, name) && name !== editingName) {
      return showNotice("A subject with that name already exists.", "error");
    }

    const currentGrade = Number($("current-grade").value);
    const targetGrade = Number($("target-grade").value);
    const difficulty = Number($("subject-difficulty").value);
    if (![currentGrade, targetGrade].every((n) => Number.isInteger(n) && n >= 0 && n <= 9)) {
      return showNotice("Grades must be whole numbers from 0 to 9.", "error");
    }

    let topics = null;
    if (getMode() === "topics") {
      topics = {};
      for (const item of topicDraft) {
        const topicName = item.name.trim();
        if (!topicName) return showNotice("Every topic needs a name.", "error");
        if (Object.prototype.hasOwnProperty.call(topics, topicName)) return showNotice("Topic names must be unique within a subject.", "error");
        topics[topicName] = { ...(item.original || {}), difficulty: Number(item.difficulty), last_revised: item.last_revised ?? 0 };
      }
      if (!Object.keys(topics).length) return showNotice("Add at least one topic, or choose whole-subject tracking.", "error");
    }

    const old = editingName ? subjects[editingName] : null;
    const nextSubject = {
      ...(old || {}),
      current_grade: currentGrade,
      target_grade: targetGrade,
      difficulty,
      revision_platforms: platformDraft.map((value) => value.trim()).filter(Boolean),
      topics,
      last_revised: old ? old.last_revised : 0
    };
    if (topics) {
      Object.entries(topics).forEach(([topicName, topic]) => {
        const previous = old && old.topics && old.topics[topicName];
        topic.last_revised = previous ? previous.last_revised ?? 0 : (topicDraft.find((entry) => entry.name.trim() === topicName).last_revised ?? 0);
      });
    }

    if (editingName && editingName !== name) delete subjects[editingName];
    subjects[name] = nextSubject;
    resetForm();
    renderSubjects();
    renderPreview();
    showNotice(name + (old ? " updated." : " added.") + " Your changes are still only in this browser.", "success");
  }

  function validateImportedSubjects(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("The file must contain a JSON object of subjects.");
    }
    const names = Object.keys(data);
    if (!names.length) throw new Error("This file does not contain any subjects.");
    for (const name of names) {
      const subject = data[name];
      if (!name.trim() || !subject || typeof subject !== "object" || Array.isArray(subject)) {
        throw new Error('The subject "' + name + '" has an invalid format.');
      }
      // last_revised is optional in older subjects.json files.
      // If it is absent, initialise it to 0 rather than rejecting the whole file.
      for (const field of ["current_grade", "target_grade", "difficulty", "revision_platforms", "topics"]) {
        if (!(field in subject)) throw new Error('"' + name + '" is missing the "' + field + '" field.');
      }
      if (!("last_revised" in subject)) subject.last_revised = 0;
      if (!Number.isFinite(Number(subject.current_grade)) || !Number.isFinite(Number(subject.target_grade)) ||
          !Number.isFinite(Number(subject.difficulty)) || !Array.isArray(subject.revision_platforms) ||
          !(subject.topics === null || (subject.topics && typeof subject.topics === "object" && !Array.isArray(subject.topics)))) {
        throw new Error('The data for "' + name + '" does not match the Subject Picker format.');
      }
      if (subject.topics) {
        for (const [topicName, topic] of Object.entries(subject.topics)) {
          if (!topicName.trim() || !topic || typeof topic !== "object" || Array.isArray(topic) ||
              !Number.isFinite(Number(topic.difficulty))) {
            throw new Error('A topic in "' + name + '" has an invalid format.');
          }
          // Topic revision timestamps are also optional in some older files.
          if (!("last_revised" in topic)) topic.last_revised = 0;
        }
      }
    }
    return data;
  }

  async function importJsonFile(file) {
    if (!file) return;
    $("import-file-name").textContent = file.name;
    try {
      const parsed = JSON.parse(await file.text());
      const imported = validateImportedSubjects(parsed);
      if (Object.keys(subjects).length && !window.confirm("Replace the subjects currently in the editor with the uploaded file?")) {
        $("import-json").value = "";
        $("import-file-name").textContent = "Import cancelled";
        return;
      }
      Object.keys(subjects).forEach((key) => delete subjects[key]);
      Object.entries(imported).forEach(([name, subject]) => {
        subjects[name] = JSON.parse(JSON.stringify(subject));
      });
      resetForm();
      renderSubjects();
      renderPreview();

      // Load the first imported subject into the form so the editor is
      // immediately populated. Other imported subjects remain in the list.
      const firstImportedSubject = Object.keys(subjects)[0];
      if (firstImportedSubject) loadForEdit(firstImportedSubject);

      showNotice("Imported " + Object.keys(subjects).length + " subject(s) from " + file.name + ". The first subject is loaded in the editor; choose Edit on another subject to change it.", "success");
    } catch (error) {
      showNotice("Could not import this file: " + error.message, "error");
      $("import-file-name").textContent = "Import failed";
    } finally {
      $("import-json").value = "";
    }
  }

  function downloadJson() {
    if (!Object.keys(subjects).length) return;
    const blob = new Blob([JSON.stringify(subjects, null, 2) + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "subjects.json";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showNotice("Your subjects.json has been downloaded. Upload it on the Subject Picker homepage to get started.", "success");
  }

  function start() {
    platformDraft = [];
    topicDraft = [];
    renderPlatforms();
    renderTopics();
    renderPreview();
    $("subject-form").addEventListener("submit", saveSubject);
    $("import-json").addEventListener("change", (event) => {
      importJsonFile(event.target.files && event.target.files[0]);
    });
    $("subject-difficulty").addEventListener("input", () => {
      $("subject-difficulty-output").textContent = $("subject-difficulty").value + " / 10";
    });
    document.querySelectorAll('input[name="tracking-mode"]').forEach((radio) => radio.addEventListener("change", updateMode));
    $("add-platform").addEventListener("click", () => { platformDraft.push(""); renderPlatforms(); const inputs = $("platform-list").querySelectorAll("input"); inputs[inputs.length - 1].focus(); });
    $("add-topic").addEventListener("click", () => { topicDraft.push({ name: "", difficulty: 5, last_revised: 0 }); renderTopics(); $("topic-list").querySelector("input").focus(); });
    $("cancel-edit").addEventListener("click", resetForm);
    $("download-json").addEventListener("click", downloadJson);
  }

  start();
})();