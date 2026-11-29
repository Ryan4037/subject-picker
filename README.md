# Subject Picker

A free, browser-based revision picker. Students open the site, upload their own `subjects.json`, and get a recommendation for what to revise next.

**No accounts, no database, no server-side upload, and no personal subject data in this repository.** The JSON file is read locally by the student's browser.

## Website address

The site will be available at:

https://ryan4037.github.io/subject-picker/

## How students use it

1. Open the website.
2. Select their own `subjects.json` file from their computer.
3. The page ranks their subjects or topics using the scoring formula below.
4. After revising the suggested item, click **I've revised this**.
5. Click **Download updated JSON** to save the new revision timestamp.
6. Next time, upload the downloaded `subjects-updated.json` file.

The browser does not modify the original file on the student's computer. It creates a new download when the student chooses to save their changes.

## Privacy

The selected JSON file is read with the browser's local File API. This project contains no code that sends the selected file to a server. No student JSON file is part of this repository or the GitHub Pages deployment.

Revision changes exist only in the open browser tab until downloaded. If the student closes or refreshes the page before downloading, those changes are lost. Students should download the updated JSON before leaving the page.

The page itself is public, as intended. Any revision resource links in a student's JSON are opened on their own external websites only when clicked.

On a shared computer, students should use separate browser profiles and not leave downloaded JSON files in a shared folder. This site does not provide accounts or password-protected storage.

## JSON file format

The top-level object uses subject names as keys. A subject can be tracked as one whole item (`"topics": null`) or split into topics. `last_revised` values are Unix timestamps in seconds; `0` or `null` means never revised.

Example structure (replace these made-up details with your own):

```json
{
  "Mathematics": {
    "current_grade": 6,
    "target_grade": 8,
    "difficulty": 5,
    "revision_platforms": [
      "Example revision site: https://example.com"
    ],
    "topics": null,
    "last_revised": 0
  },
  "Biology": {
    "current_grade": 6,
    "target_grade": 8,
    "difficulty": 6,
    "revision_platforms": ["Class notes", "Example site: https://example.org"],
    "topics": {
      "Cells": { "difficulty": 4, "last_revised": 0 },
      "Forces": { "difficulty": 8, "last_revised": 0 }
    }
  }
}
```

Required fields for each subject:

- `current_grade`: number
- `target_grade`: number
- `difficulty`: number from 1 to 10
- `revision_platforms`: array of text strings (can be empty)
- `topics`: `null` for whole-subject tracking, or an object containing topic names and each topic's `difficulty` (1–10) and optional `last_revised`
- `last_revised`: optional Unix timestamp for whole-subject entries

For a topic-based subject, each topic's `last_revised` field is used. The subject-level `difficulty` is kept in the format but topic difficulty determines the revisit interval for each topic.

## Scoring formula

The original Subject Picker scoring logic is preserved.

The ideal revisit interval scales linearly from 4 days for difficulty 10 to 14 days for difficulty 1:

```text
ideal_interval = 4 + (14 - 4) * (10 - difficulty) / 9
overdue_ratio = days_since_last_revised / ideal_interval
score = overdue_ratio² + 2 * (current_grade - target_grade)
```

The item with the highest score is recommended. A never-revised item is treated as 365 days overdue.

## Files

- `index.html` — homepage and upload interface
- `creator.html` — browser-based subjects.json creator
- `style.css` — responsive styling
- `app.js` — file validation, scoring, display and updated-JSON download
- `creator.js` — subject/topic editor, live JSON preview, validation and download
- `.github/workflows/deploy.yml` — manual GitHub Pages deployment

# Happy Revision!


## Theme support for future pages

All pages on the site should include the shared `style.css` stylesheet and `theme.js` script. Add the standard theme toggle button to the page header using the `theme-toggle` ID and the `theme-icon` / `theme-label` elements. The shared script reads and saves the `subject-picker-theme` preference in local storage, so the selected theme stays consistent when visitors move between pages. Use the existing CSS variables (such as `--ink`, `--paper`, `--canvas`, `--line`, and `--muted`) for new components, and add dark-theme overrides only where a component uses hard-coded colours.
