# LLM News Brief

LLM News Brief is a starter kit for building an AI-curated publication around sources you already follow. Google Apps Script exports research from a dedicated Gmail inbox to Google Drive. A ChatGPT scheduled task reads the export, follows leads to public sources, writes and fact-checks a brief, and delivers a native Google Doc. You choose the topics, audience, sources, and editorial standards.

[Subway Alumni Brief](https://subwayalumni.com/brief) is the real-world example that inspired this project. The [original write-up](https://gist.github.com/secondrealm/36ad8e236b574a911e3b26965611e917) describes its earlier design.

## How it works

Apps Script handles repeatable operations: email filtering, export verification, checkpoints, recovery, and cleanup. Script Properties retain workflow state between runs. ChatGPT makes editorial decisions: which leads to follow, what matters to readers, how to attribute facts, and whether an edition is ready. The Approved folder is the handoff to a reader or an optional publisher.

```mermaid
flowchart LR
    Gmail["Dedicated Gmail inbox"] --> Script["Google Apps Script"]
    Script <--> State["Script Properties"]
    Script --> Research["Drive · Research"]
    Research --> Task["ChatGPT scheduled task"]
    Web["Public sources"] --> Task
    Task --> Approved["Drive · Approved"]
    Approved -->|Verify approval before cleanup| Script
    Approved -.-> Publisher["Optional external publisher"]
```

## 1. Prepare the accounts and Drive folders

- Use a Google account with Gmail, Drive, Docs, and Apps Script. A dedicated research mailbox is recommended because exports contain plain-text email bodies and Gmail thread links.
- Use a ChatGPT account or workspace with scheduled tasks, public web research, and Google Drive actions that can read research and create, edit, and move native Google Docs. Test these actions in the scheduled workflow you intend to use.
- In the dedicated account's My Drive, create two private folders called **Research** and **Approved**. Copy each folder ID from the part after `/folders/` in its URL. Use separate folders and leave access restricted to the people and accounts involved.
- Send Google Alerts, newsletters, or other selected research to the dedicated inbox.

## 2. Install and authorize Apps Script

Create a standalone project at [script.google.com](https://script.google.com/) while signed in to the dedicated account. Replace the contents of `Code.gs` with [apps-script.js](apps-script.js). Customize the settings at the top of your copy.

| Setting | What to enter |
| --- | --- |
| `ACCOUNT` | The Gmail address that runs the script. |
| `RESEARCH_FOLDER`, `APPROVED_FOLDER` | The two Drive folder IDs. |
| `TIMEZONE` | An IANA time zone, such as `America/New_York`. |
| `MORNING_EXPORT_MINUTE`, `EVENING_EXPORT_MINUTE` | Minutes since local midnight. Defaults are 07:50 and 18:50. |
| `EXPORT_WINDOW_MINUTES` | How long after each start the script can run that edition. Default is 70 minutes. Keep both windows within the same local day and avoid overlaps. |
| `CLEANUP_DELAY` | Minimum age of a research file, in milliseconds, before eligible cleanup. Default is one hour. |
| `INITIAL_LOOKBACK` | How far back the first export searches, in milliseconds. Default is 24 hours. |
| `excludeMessage(message)` | Add your own sender or subject rules here. The sample excludes certain Google account notices and the exact subject `llm news brief test`. |

Select `setupAutomation` in the Apps Script editor and click **Run**. Review and authorize the Google permissions requested for the script. Open **Triggers** to verify that `runAutomation` has one five-minute time-driven trigger for this account. Running setup again replaces that account's existing trigger for this handler. Time-driven triggers run under the account that installed them. [Google's installable trigger guide](https://developers.google.com/apps-script/guides/triggers/installable)

## 3. Configure the editorial task

Connect Google Drive in ChatGPT using the account with access to both folders. Make a private copy of [editorial-prompt.md](editorial-prompt.md). Replace the account, folder IDs, audience, topic, and related topics. Customize editorial priorities and exclusions, and use the script's time zone in the prompt and schedule.

Create a morning task and an evening task with the same editorial prompt. In each schedule, identify its edition designation and tell the task to use the date of the scheduled occurrence in your chosen time zone. Set each task to run after its export starts. For example, start the export windows at **07:50** and **18:50** and try editorial schedules at **08:20** and **19:20** in the same time zone. Adjust the buffer based on actual export times.

Keep the edition filenames, approval prefix, and Markdown markers aligned with the script. The approved handoff includes the matching edition, correction count, Title, TL;DR, approval line with the actual Google Doc ID and UTC timestamp, and a literal Markdown body with numbered source notes. [See a complete example](example-brief.md).

Scheduled task timing, app access, and approvals can vary. A successful test in an ordinary chat does not establish that the same actions will work unattended. If a scheduled run cannot read its matching export or complete the Drive handoff, check its report and complete the edition manually if appropriate. [Scheduled tasks in ChatGPT](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt) · [Google Drive app setup](https://help.openai.com/en/articles/10929079-google-drive-app-and-setup-in-chatgpt)

## 4. Test the full workflow

1. Use the folders you just created. Send a harmless test email with a distinctive subject and a relevant public source link. Send a second message with the subject `llm news brief test` to check filtering.
2. Wait for an export window, or temporarily set one window around your local test time and run `runAutomation` in the editor. Check **Executions** and confirm that Research contains the expected `Research - YYYY-MM-DD-morning.txt` or `Research - YYYY-MM-DD-evening.txt`. Verify the included and excluded messages. A second run in the same window should leave one export.
3. Test the editorial task with enough genuine public material to support an edition. Confirm that it reads the matching export, opens the sources, and delivers one native Google Doc in Approved. Check the title, actual approval ID and timestamp, literal Markdown, and citation links.
4. Before approval, verify the export stays in Research. After the configured delay and a successful Apps Script run, verify the corresponding research file moves to Drive Trash and the approved Doc stays in Approved. Restore any temporary schedule settings when you finish.

## Failure recovery

| Symptom | What to check |
| --- | --- |
| No research file | Check **Executions**, the installing Google account, folder access, the trigger, and the configured time zone and windows. Retry `runAutomation` within the window after correcting the issue. |
| An export window was missed | The next export searches from the last successful checkpoint. Check `INITIAL_LOOKBACK` if there has never been a successful export. Older research exports still in Research can extend the search window. |
| Unexpected existing research file | Inspect the named file and the execution log. Retain any useful research before moving a conflicting or incomplete file out of Research. Retry within the window or allow the next edition to collect the backlog. |
| Task cannot read the export or save the Doc | Check the task's connected account, folder permissions, and pending approvals. Once access works, rerun the intended edition with its original date and designation. Check Approved yourself before retrying an ambiguous delivery. |
| Research stays in Drive | Check the cleanup delay, the exact native Doc name, matching edition metadata, its actual Doc ID in the approval line, Markdown markers, and permission to move files to Trash. An edition withheld by the editor has no approval. |

The script records `LAST_SUCCESSFUL_EXPORT` and `LAST_EDITION` in Script Properties. It advances them after verifying the Drive export and saving its range metadata. On retry it can recognize an existing export with valid metadata. Cleanup can also trash older exports whose complete research range was carried into an approved edition, once each file is old enough.

## Optional website publishing

An external publisher can read native Docs from Approved, extract the literal Markdown between the markers, and copy Title and TL;DR into its own publication metadata. The publisher owns validation, duplicate prevention, publication timestamps, disclosures, website updates, and distribution. For example, Subway Alumni uses the Google Doc ID to identify a publication across retries and keeps published editions in a Markdown archive. This repository provides the Docs handoff.

## Costs, quotas, and limitations

- No paid API credits or extra hosting are required for collection and editorial delivery. A ChatGPT subscription may be required. Task, app, and model limits vary by plan and workspace.
- Google applies Apps Script quotas for Gmail and Drive operations, execution time, and trigger runtime. Large inboxes and backlogs may exceed these limits. Keep the inbox focused and tailor the initial lookback and filters to the volume. [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas)
- The filter is a starting point. Review the material your mailbox receives and keep folder IDs, account details, and research in your private setup.
- AI review can miss facts, context, or stories. Use the source notes to verify reporting and decide how you will handle reader corrections.
- The script is a generalized template. Validate it with your own Google account and scheduled task before relying on it for a publication.

[MIT License](LICENSE)
