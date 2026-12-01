# My Secretary

A local desktop workspace for tasks, notes, deadlines, and task-focused AI assistance. Organize work on a Kanban board, plan with a Shamsi calendar, write rich Markdown, and export task briefs without an account or hosted task database.

**Platforms:** macOS Apple Silicon · Windows x64 · Linux x64

AI assistance is introduced in **v2.6.0**. Check the [release notes](https://github.com/mr-farshad-r/my-secretary/releases) for features available in your installed version.

![Kanban board with priorities, categories, deadlines, and comment counts](docs/screenshots/board.png)

## What you can do

| Area | Features |
| --- | --- |
| Tasks | Drag-and-drop Kanban, independent task status, priorities, categories, custom fields, drafts, comments, activity timeline, archive and restore |
| Planning | Shamsi and Gregorian dates, optional deadlines and times, monthly calendar, ICS events, contribution shading, desktop reminders |
| Writing | Markdown previews, tables, checklists, code highlighting, Mermaid diagrams, emoji pickers, fullscreen task details |
| Notes | A full-page Markdown notebook, split view, reusable templates, dynamic placeholders, custom fields, HTML/Markdown export, Teams copy |
| Exports | JSON, PDF, and Markdown task exports, optional comments, styled PDFs, JSON backup and restore |
| AI | Custom OpenAI-compatible and Anthropic connections, model discovery, default model, English/Persian summaries, temporary task chat |
| Preferences | Light/dark themes, reduced motion, launch at login, calendar feed configuration, update checks |

## Screenshots

Screenshots show the actual current interface with fictional tasks in an isolated profile. AI answers and provider/model names are demonstration fixtures, not live API results. No real API keys or personal tasks are shown.

| Planning | Writing |
| --- | --- |
| **Dark board**<br>![Dark Kanban board](docs/screenshots/board-dark.png) | **Task details**<br>![Task details with description tabs and Markdown preview](docs/screenshots/task-editor.png) |
| **Shamsi calendar**<br>![Calendar with task deadlines and a sample ICS event](docs/screenshots/calendar.png) | **Fullscreen preview**<br>![Fullscreen task details with a rich Markdown preview](docs/screenshots/task-fullscreen.png) |
| **Archive**<br>![Archived tasks and restore actions](docs/screenshots/archive.png) | **Markdown notebook**<br>![Notebook editor and formatted preview side by side](docs/screenshots/note.png) |

| Task tools | AI assistance |
| --- | --- |
| **Export dropdown**<br>![Task export dropdown with comments checkbox and three formats](docs/screenshots/task-export.png) | **Persian summary**<br>![Temporary AI task summary displayed right to left](docs/screenshots/ai-summary.png) |
| **Comments and emoji**<br>![Comment composer and searchable emoji dropdown](docs/screenshots/comments-emoji.png) | **Task chat**<br>![Task chat bottom sheet with model selection and Copy response](docs/screenshots/task-chat.png) |
| **PDF brief**<br>![First page of a styled PDF task export](docs/screenshots/task-pdf.png) | **AI settings**<br>![Custom API configuration and default AI preferences](docs/screenshots/ai-settings.png) |

## Tasks and board

- Move and reorder cards across **To do**, **In progress**, and **Done** by dragging them. Board position and task status are independent.
- Set a status: **WIP**, **Pending**, **Code Review**, **Done**, or **Canceled**. Add an optional reviewer for Code Review or a reason for Pending/Canceled; these changes appear in the activity timeline.
- Choose **High**, **Medium**, or **Low** priority. Cards show status, priority, category, deadlines, time remaining/overdue, comment counts, and custom-field counts.
- Create, rename, and delete categories; filter each board column by category.
- Add custom label/value fields. URL values can be opened or previewed from task details.
- Other task properties save automatically when changed. Descriptions have a separate draft workflow: automatic draft saving, **Save draft**, **Revert draft**, and **Save description** to publish edits.
- View creation/update timestamps. Add or delete comments, with Shamsi timestamps and automatic text direction. The comment composer sits above the activity list.
- Use **Archive all** in Done to clear that column, then visit **Archive** and **Restore to Done** individual tasks. Archived tasks appear newest first by archive time or later edits, comments, and description drafts. Search by title, description, category, status, priority, dates, or custom fields.

### Rich descriptions and comments

Use the description toolbar for headings, bold, italic, lists, links, fenced code, and preview. The icon beside Close expands the entire task modal to fill the window; toggle again or press Escape to restore it.

Descriptions, comments, and notes render Markdown tables, nested lists, checklists, quotes, links, images, syntax-highlighted code, and fenced Mermaid diagrams. Parsing, highlighting, and diagram rendering are bundled for offline use. Remote images and external links still require a connection. Unknown code languages remain plain text; invalid Mermaid diagrams retain their source.

````markdown
## Delivery checklist
- [x] Review requirements
- [ ] Complete QA

| Owner | Next step |
| --- | --- |
| Team | Accessibility review |

```mermaid
flowchart LR
  Draft --> Review --> Done
```
````

Use the emoji button in descriptions or comments to search emoji names and browse categories. The picker uses system fonts and filters unsupported color emoji; appearance depends on the OS. The Iran flag remains available.

## Calendar and reminders

The header shows the current Shamsi and Gregorian dates. Enter an optional Shamsi deadline to convert it to Gregorian, and optionally add a time. The monthly calendar shows both date systems, task deadlines, and contribution shading based on tasks, events, and activity.

Add an **ICS calendar link** in Settings to show external events. The feed refreshes every five minutes while the app runs; **Refresh** fetches it immediately. Open an event for its date, time, location, and description, including automatic RTL for Persian content.

Native desktop reminders appear five minutes before timed task deadlines and calendar events. At 11:00, active tasks due the next day can generate a reminder. The app must be running, and notifications must be allowed by your operating system.

## Notebook and templates

Open **Note** for a single full-page Markdown notebook that saves automatically on this device. Choose editor, preview, or split view, and set LTR/RTL direction.

- Use the formatting toolbar, checklists, quotes, and a table generator with custom rows and columns.
- Insert meeting notes, a daily journal, or a project plan. **Manage templates** lets you add, edit, or delete reusable templates and their custom fields.
- Dynamic placeholders resolve when a template is inserted: `{{date}}`, `{{jDate}}`, `{{time}}`, `{{jFullDatetime}}`, and `{{fullDateTime}}`. The `j` variants use the Jalali calendar.
- Define named custom fields such as `jira`. Keep `{{jira}}` in the source and fill its value above the editor; preview and resolved exports use that value. Field values support Markdown. Reusing a field key shares its current value.
- For a custom link label, set `jira` to `https://example.com/issue`, then write `[Task]({{jira}})`.
- **Export Markdown** and **Copy Markdown** resolve custom fields; the editor keeps the original source and placeholders. **Export HTML** creates a formatted document with the chosen direction and code colors.
- **Copy Teams** copies formatted content, links, resolved fields, and a plain-text fallback for pasting into Microsoft Teams.

Notes and templates are separate from the task database and are not included in task backups. Use the note export buttons to keep a copy of your writing.

## Task exports and backups

Click the **download icon** in the task header and choose a format. The **Include comments** checkbox controls whether task activity and posted comments are included.

| Format | Output |
| --- | --- |
| JSON | Structured task data, original description, custom fields, dates, timestamps, and optional activity/comments |
| Markdown | A readable task document with metadata, original description, custom fields, and optional activity/comments |
| PDF | A formatted task brief with a prominent title, metadata cards, section headings, styled tables, Mermaid diagrams, and page numbers |

Exports use the current task details, including unsaved edits, and open the native save dialog. Exporting does not replace the original task or publish its description draft. Temporary AI summaries and chat history are not included.

**Settings → Export all data** saves a JSON backup of tasks, categories, comments, and description drafts. **Import backup** replaces those entities after confirmation. It is not a merge operation. Notes, templates, AI connections, API keys, and interface preferences are outside that backup.

## AI connections, summaries, and chat

### Connect a provider

1. Open **Settings → AI connections** and choose **+ Add**.
2. Enter a connection name, API type, base URL, and API key.
3. Select **Save connection**. The app retrieves the available model list, including subsequent pages. Use **Refresh models** to reload it later.
4. Choose a **Default model** for summaries and chat.
5. Set **Summary language** to **English** or **Persian**. This setting affects summaries only.

| API type | Example base URL |
| --- | --- |
| OpenAI compatible | `https://api.openai.com/v1` |
| Anthropic | `https://api.anthropic.com/v1` |
| Custom compatible provider | Its HTTPS API base URL, including its version path when required |
| Local compatible server | HTTP on `localhost`, `127.0.0.1`, or `[::1]`, including its port and API path |

Connections require an API key. Model discovery lists what the provider returns; choose a **text chat model**, since embedding, image, or other listed models may not support conversations. The OpenAI-compatible integration uses `/models` and `/chat/completions`; Anthropic uses `/models` and `/messages`.

Keys use OS-backed encryption and are never returned to the page, written to browser storage, or included in task backups/exports. Leave the key field blank to keep an existing key. Changing an endpoint requires entering the key again. Linux requires a supported keyring; the app does not use insecure plaintext fallback. Connections can be edited or removed in Settings.

### Summarize a task

Task descriptions have **Original** and **AI summarized** tabs. Selecting AI summarized generates a summary from current task details and activity, including unsaved edits, using the default model. **Regenerate** requests another answer. Unchanged summaries are reused in the current app session.

Persian summaries display right to left; English summaries display left to right. Summarizing never replaces or edits the original description.

### Chat about a task

The **chat icon** in the task header opens a bottom sheet. Ask questions about requirements, blockers, decisions, or next steps using the task’s current details and activity as context.

- Use the default model or choose a temporary model from the dropdown without changing Settings.
- Choose **Long**, **Medium**, or **Short** answer length beside the model selector (Medium is the default). Send with **Enter**, the button, or **Cmd/Ctrl+Enter**; use **Shift+Enter** for a new line. **Stop** cancels an in-flight request. **New chat** clears that task’s conversation.
- Chat input and responses automatically follow the language’s text direction. The summary-language setting does not affect chat.
- **Copy response** copies an assistant answer as Markdown.
- Conversations are isolated per task during the app session.

**Summaries and chats are temporary:** they stay in memory, are never saved to the database, and are cleared when the app closes. The UI displays this notice.

Task details and activity are sent to the chosen provider only when you request a summary or send a question. Your provider’s usage charges, availability, and context limits apply. AI responses can contain mistakes.

## Settings and shortcuts

Settings include light/dark appearance, interface animations, launch at login, an ICS feed, AI connections/defaults, update checks, and backup/import. The app checks for updates at startup and can open the release page when a newer version is available.

| Shortcut | Action |
| --- | --- |
| Cmd/Ctrl + N | New task |
| Cmd/Ctrl + Enter | Save task; send a message when focused in task chat |
| Escape | Close the active dialog; exit fullscreen task details first |

## Download

Download the latest installer from the [GitHub Releases page](https://github.com/mr-farshad-r/my-secretary/releases/latest):

- **Apple Silicon macOS:** download the ARM64 `.dmg`
- **Windows 64-bit:** download the `.exe` installer
- **Linux 64-bit (x64):** download the `.AppImage` or portable `.tar.gz` archive

## macOS installation

1. Download and open the ARM64 `.dmg` file.
2. Drag **My Secretary** into the **Applications** folder.
3. Open the app from Applications.

### “App is damaged” warning

The current macOS build is not signed or notarized with an Apple Developer certificate. macOS Gatekeeper may display:

> “My Secretary.app” is damaged and can’t be opened.

If you trust the release downloaded from this repository, open Terminal and remove the quarantine attribute:

```bash
xattr -dr com.apple.quarantine "/Applications/My Secretary.app"
```

Then open the app again. This is a temporary workaround until signed and notarized builds are available.

## Windows installation

1. Download the Windows `.exe` installer.
2. Run the installer and choose the installation directory.
3. If Windows SmartScreen appears, review the publisher information and continue only if you downloaded the installer from this repository.

## Linux installation

Download the Linux x64 `.AppImage`, make it executable in your file manager, and open it. From a terminal in the download directory:

```bash
chmod +x my-secretary-*-linux-x86_64.AppImage
./my-secretary-*-linux-x86_64.AppImage
```

If your system does not support running AppImages, extract the portable `.tar.gz` archive and run `my-secretary` inside the extracted directory. Linux packages are built on Ubuntu 22.04; compatibility with other distributions has not yet been verified.

## Data and privacy

Task data is stored in a local SQLite database inside Electron’s application-data directory. It is excluded from Git and packaged releases. The app does not automatically upload your task database.

| Data | Storage and lifetime |
| --- | --- |
| Tasks, categories, comments, activity, description drafts | Local SQLite; included in task backups |
| Note, templates, note fields | Local browser storage; separate from task backups |
| Appearance, motion, ICS URL | Local browser storage |
| AI connection settings and default preferences | Local application-data settings file |
| API keys | OS-encrypted values in the AI settings file; excluded from backups |
| AI summaries and task chat | Memory only; cleared when the app closes |

ICS feeds, remote Markdown images, external links, update checks, and explicit AI actions use the network. A task backup does not move your AI keys or notes to another device.

Removing the app may leave its application-data directory behind. Export task backups and notes before reinstalling or moving computers.

## Development

Use Node.js 20 or newer and npm.

```bash
npm ci
npm start
```

Open developer tools with `npm run dev`. Build platform packages on their target operating system so the native SQLite dependency matches:

```bash
npm run dist:arm64
npm run dist:win
npm run dist:linux
```

### Checks

```bash
node tests/ai.cjs
node tests/release-notes.cjs
node_modules/.bin/electron tests/ai-ui.cjs
node_modules/.bin/electron tests/markdown-preview.cjs
node_modules/.bin/electron tests/task-export.cjs
node_modules/.bin/electron tests/note.cjs
node_modules/.bin/electron tests/appearance.cjs
node_modules/.bin/electron tests/timeline.cjs
node_modules/.bin/electron tests/archive.cjs
```

AI tests use mock providers and do not spend API credits. They cover credential encryption, persistence, model pagination, default/temporary models, summary language, response copying, RTL/LTR, cancellation, and task isolation. Live provider connectivity requires your own configuration.

### Refresh documentation screenshots

```bash
node_modules/.bin/electron scripts/capture-screenshots.cjs
```

This captures fictional demo data into `docs/screenshots` using a temporary profile; it does not read your task database or call an AI provider. It also creates `/tmp/secretary-docs-task.pdf`. Render its first page for the PDF screenshot:

```bash
pdftoppm -f 1 -singlefile -scale-to 1440 -png /tmp/secretary-docs-task.pdf docs/screenshots/task-pdf
```

### Releases

GitHub Actions builds macOS Apple Silicon, Windows x64, and Linux x64 packages. The Apple Silicon package is cross-built on an Intel macOS runner, then its executable, native SQLite architecture, and DMG integrity are verified before upload. Before releasing, update `package.json` and `package-lock.json`, add `docs/releases/v<version>.md`, and move applicable items from `docs/releases/unreleased.md` into the version notes. Push a matching `v<version>` tag to create the public release after all platform builds pass. Release notes include download buttons linked to GitHub’s normalized uploaded asset filenames.

## License

MIT
