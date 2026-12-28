# My Secretary

A local desktop workspace for tasks, notes, deadlines, and task-focused AI assistance. Organize work on a Kanban board, plan with a Shamsi calendar, write rich Markdown, and export task briefs without an account or hosted task database.

**Platforms:** macOS Apple Silicon · Windows x64 · Linux x64

**New in [v2.10.0](docs/releases/v2.10.0.md)** — Preview [Figma designs](#figma), link multiple Jira issues and GitLab merge requests, and compare linked requirements in AI summaries and chat.

![Kanban board with priorities, categories, deadlines, and comment counts](docs/screenshots/board.png)

## What you can do

| Area | Features |
| --- | --- |
| Tasks | Drag-and-drop Kanban, independent task status, priorities, categories, custom fields, drafts, comments, activity timeline, archive and restore |
| Jira | Formatted stories and acceptance criteria, sprint and board information, subtask assignees, time tracking and comments |
| GitLab | Merge request status, changed file count, branches, labels, pipeline, reviewers and comments |
| Figma | File thumbnails, frame previews, comments and replies |
| Planning | Shamsi and Gregorian dates, optional deadlines and times, monthly calendar, ICS events, contribution shading, desktop reminders |
| Writing | Markdown previews, tables, checklists, code highlighting, Mermaid diagrams, emoji pickers, fullscreen task details |
| Notes | A full-page Markdown notebook, split view, reusable templates, dynamic placeholders, custom fields, HTML/Markdown export, Teams copy |
| Exports | JSON, PDF, and Markdown task exports, optional comments, styled PDFs, JSON backup and restore, automatic update snapshots |
| AI | Custom OpenAI-compatible and Anthropic connections, model discovery, default model, English/Persian summaries, temporary task chat |
| Preferences | Light/dark themes, reduced motion, launch at login, calendar feed configuration, update checks |

## Screenshots

These screenshots use fictional tasks, sample Jira and GitLab responses, and simulated AI conversations in isolated profiles.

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

Long descriptions scroll inside a 300px area in the Original tab. Fullscreen removes that limit. Use the description toolbar for headings, bold, italic, lists, links, fenced code, and preview. The icon beside Close expands the entire task modal to fill the window; toggle again or press Escape to restore it.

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

Automatic snapshots include the notebook and templates in Local Storage. Manual task JSON exports exclude them. Use the note export buttons for a portable copy of your writing.

## Task exports and backups

Click the **download icon** in the task header and choose a format. The **Include comments** checkbox controls whether task activity and posted comments are included.

| Format | Output |
| --- | --- |
| JSON | Structured task data, original description, custom fields, dates, timestamps, and optional activity/comments |
| Markdown | A readable task document with metadata, original description, custom fields, and optional activity/comments |
| PDF | A formatted task brief with a prominent title, metadata cards, section headings, styled tables, Mermaid diagrams, and page numbers |

Exports use the current task details, including unsaved edits, and open the native save dialog. Exporting does not replace the original task or publish its description draft. Temporary AI summaries and chat history are not included.

**Settings → Backups → Export** saves a JSON backup of tasks, categories, comments, and description drafts. **Import backup** replaces those entities after confirmation. It is not a merge operation. Notes, templates, AI connections, API keys, and interface preferences are outside that backup.

### Automatic update backups

If you are upgrading from v2.8.0 or earlier, export your tasks and notes before replacing the app. Older versions do not create an automatic snapshot when you open the release page.

![Automatic update backups and manual task export and import](docs/screenshots/backups.png)

**Back up and view update** saves a local snapshot before opening the release page. When a changed app version or source build starts, it takes a fresh snapshot before database migrations, including on the first protected launch with existing data. The app stops if it cannot complete the backup. Checking for available updates alone does not create copies.

Open **Settings → Backups → Open folder** to find timestamped folders under the application profile’s `Backups` directory. They are kept until you remove them. Protect the folder as private data, since local preferences may contain a private calendar URL. AI, Jira, GitLab and Figma credential files are excluded.

- Use **Import backup** with `tasks.json` for tasks, categories, comments and drafts. Very old databases may only have a SQLite snapshot.
- The verified `secretary.db` includes committed writes from SQLite’s write-ahead log. For a full manual restore, quit all My Secretary instances, move the current database and its `-wal` and `-shm` files to a safe location, then copy the saved database into the profile.
- To restore notes, templates and local preferences, quit the app and replace the profile’s `Local Storage` directory with the saved one after preserving the current directory. These files are separate from task JSON.

## Linked work

A task can have several Jira issues, GitLab merge requests and Figma designs. Choose **+ Add** in any section to link another item. Select a link to switch previews. **Unlink** removes just the selected reference. The board shows counts, and archive search, exports and backups include all references. Existing single links remain attached.

## Figma

1. Open **Settings → Figma**. Use a Figma personal access token with [current_user:read](https://developers.figma.com/docs/rest-api/users-endpoints/) to verify your account and [file_content:read](https://developers.figma.com/docs/rest-api/file-endpoints/) to read designs. Add [file_comments:read](https://developers.figma.com/docs/rest-api/comments-endpoints/) to read discussions. Choose **Test and save**.
2. In a task, expand **Figma**, paste a file or frame URL and choose **Link design**. For a new task, finish with **Create task**.
3. Choose **View details** for a larger preview and discussion. File links show a file thumbnail and file-wide comments. Frame links show a rendered image and threads pinned to that node or its children. If comments are unavailable, you can still preview the design. **Refresh** requests current data.

**Disconnect** removes the encrypted token and preserves task links. Only the normalized design URL is stored with the task.

## Jira

| Connection settings | Linked task with sample Jira data |
| --- | --- |
| ![Jira connection settings](docs/screenshots/jira-settings.png) | ![Linked issue with parent story and comments](docs/screenshots/jira-task.png) |

1. Open **Settings → Jira** and enter your HTTPS Jira site or REST v2 URL. Create a [personal access token](https://confluence.atlassian.com/enterprise/using-personal-access-tokens-1026032365.html) in your Jira profile, paste it into the password field and select **Test and save**. The app checks your identity before replacing any existing token.
2. Expand **Jira** in a new or existing task. Paste an issue key like `PAY-123` or a `https://jira.example.com/browse/PAY-123` link and choose **Link issue**. For a new task, finish with **Create task**.
3. Expand Jira on a linked task to load its current details. Choose **View details** for the description, creation and update times, estimates, time spent and time remaining. Select a related issue to open its details, then use **Back** to return. **Open in Jira** opens the current issue in your browser. Use **Refresh** to reload, **Load older comments** for earlier replies, or **Unlink** to remove the local association.

The integration uses read-only requests to the [Jira REST v2 API](https://docs.atlassian.com/software/jira/docs/api/REST/8.13.2/) on the configured site. The dialog displays Jira-formatted descriptions, story descriptions, acceptance criteria and comments. GitLab Bot mentions show labeled links and quoted merge request titles. It uses Jira’s rendered fields when available and handles common wiki markup locally otherwise. External links open in your browser. Embedded images are represented by their available text labels. Jira edits stay in Jira. The issue key appears on the board, in archive search, task exports and backups. Live details and comments stay separate from local activity.

The details dialog shows components, Function, Sprint, Active Sprint, Story Description and Acceptance-Criteria. Custom fields are matched by name on your Jira server. If Active Sprint is empty, the app uses sprints marked active by Jira. The subtasks table shows the key, summary, status and assignee. Click a row or use the keyboard to open its issue key. Parent and linked issues stay under Related work. **Unassigned** means Jira returned no owner. **Unavailable** means the owner could not be retrieved.

![Jira details with sample story fields and sprint information](docs/screenshots/jira-details.png)

The [Jira Software board API](https://docs.atlassian.com/jira-software/REST/9.12.0/) checks visible project boards in groups of eight. Each matching board shows the column mapped to the issue status. Use **Check more boards** when available. Limited board access does not prevent reading the issue.

The site and token are encrypted together. Enter both again if you previously saved only a token. Changing sites keeps local issue keys and resolves them against the new site.

**Disconnect** removes the encrypted token from this device and keeps task links. Revoke a token in Jira to invalidate it.

## GitLab merge requests

1. Open **Settings → GitLab** and enter your HTTPS site or API v4 URL, such as `https://gitlab.example.com/api/v4`. Enter a personal access token with [read_api access](https://docs.gitlab.com/security/tokens/access_token_scopes/) and select **Test and save**. The app verifies the account before saving the connection.
2. Expand **GitLab** in a task. Paste the merge request URL or a reference such as `group/subgroup/project!271` and choose **Link MR**. Finish new tasks with **Create task**.
3. Review the labels, branches, state, pipeline, author, reviewers, assignees and Markdown description. **View details** also shows comments and **Open in GitLab**. Use **Refresh** to reload or **Unlink** to remove the reference from this task.

The [GitLab merge requests API](https://docs.gitlab.com/api/merge_requests/) supplies the file count. **Pending** means GitLab has not reported it yet. **1000+** is GitLab’s capped count. The app reads comments without system events and does not download file diffs.

Only the project path and merge request number are stored with the task, included in backups and exports, and searchable in the archive. Changing the GitLab site resolves those references on the new site. **Disconnect** deletes the local token and keeps task references.

| Connection settings | Merge request with sample data |
| --- | --- |
| ![GitLab settings](docs/screenshots/gitlab-settings.png) | ![Merge request details](docs/screenshots/gitlab-details.png) |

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

When you request a summary or send a question, the app sends task details, activity and linked context to the chosen provider. This includes Jira requirements, GitLab merge request details, Figma page names or visible frame text and up to ten recent comments per link. Long sources may be shortened. Preview images, integration credentials and code diffs are excluded.

The model is asked to cite conflicting evidence across sources and suggest what needs clarification. The app separately shows merge conflicts reported by GitLab and identifies inaccessible sources or comments. A partial comparison can miss discrepancies. Your provider’s usage charges, availability, and context limits apply. AI responses can contain mistakes.

## Settings and shortcuts

Settings has eight categories. General includes the theme, animations, launch at login and update checks. The other categories are Calendar, Jira, GitLab, Figma, AI connections, Backups and Shortcuts. The app checks for updates at startup and can open the release page when a newer version is available.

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
| Jira, GitLab and Figma connections | OS-encrypted in separate local files, excluded from backups |
| AI API keys | OS-encrypted values in the AI settings file; excluded from backups |
| AI summaries and task chat | Memory only; cleared when the app closes |

Jira, GitLab and Figma requests, ICS feeds, remote Markdown images, external links, update checks, and explicit AI actions use the network. A task backup does not move your AI keys or notes to another device.

Removing the app may leave its application-data directory behind. Export task backups and notes before reinstalling or moving computers.

## Development

Use Node.js 20 and npm to match the release workflow. Before changing an existing checkout, run `npm run backup` with its dependencies installed and verify the snapshot path. This mode exits before migrations.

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
node tests/jira.cjs
node tests/gitlab.cjs
node tests/figma.cjs
node_modules/.bin/electron tests/jira-ui.cjs
node tests/release-notes.cjs
node_modules/.bin/electron tests/ai-ui.cjs
node_modules/.bin/electron tests/markdown-preview.cjs
node_modules/.bin/electron tests/task-export.cjs
node_modules/.bin/electron tests/note.cjs
node_modules/.bin/electron tests/appearance.cjs
node_modules/.bin/electron tests/timeline.cjs
node_modules/.bin/electron tests/backup.cjs
node_modules/.bin/electron tests/archive.cjs
```

The Jira, GitLab and Figma checks use mock APIs. The backup test uses a temporary database and verifies a restore. AI tests use mock providers and do not spend API credits. They cover credential encryption, persistence, model pagination, default/temporary models, summary language, response copying, RTL/LTR, cancellation, and task isolation. Live provider connectivity requires your own configuration.

### Refresh documentation screenshots

```bash
node_modules/.bin/electron scripts/capture-screenshots.cjs
node_modules/.bin/electron tests/jira-ui.cjs docs/screenshots
```

This captures fictional demo data into `docs/screenshots` using a temporary profile; it does not read your task database or call an AI provider. It also creates `/tmp/secretary-docs-task.pdf`. Render its first page for the PDF screenshot:

```bash
pdftoppm -f 1 -singlefile -scale-to 1440 -png /tmp/secretary-docs-task.pdf docs/screenshots/task-pdf
```

### Releases

GitHub Actions builds macOS Apple Silicon, Windows x64, and Linux x64 packages. The Apple Silicon package is cross-built on an Intel macOS runner, then its executable, native SQLite architecture, and DMG integrity are verified before upload. Before releasing, update `package.json` and `package-lock.json`, add `docs/releases/v<version>.md`, and move applicable items from `docs/releases/unreleased.md` into the version notes. Push a matching `v<version>` tag to create the public release after all platform builds pass. Release notes include download buttons linked to GitHub’s normalized uploaded asset filenames.

## License

MIT
