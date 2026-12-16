# LLM News Brief

LLM News Brief is a starter kit for building an AI-curated publication around sources you already follow. Google Apps Script exports research from a dedicated Gmail inbox to Google Drive. Use Codex automations to read the export, conduct independent web research, write and fact-check the brief, and save a native Google Doc to the Approved folder. You choose the topics, audience, sources, and editorial standards.

[Subway Alumni Brief](https://subwayalumni.com/brief) is the real-world example that inspired this project. The [original write-up](https://gist.github.com/secondrealm/36ad8e236b574a911e3b26965611e917) describes its earlier design.

[Baseball AMPS](https://baseballamps.com/) is another real-world example, adapting the workflow for daily curated baseball analytics news on X and a weekly newsletter on Substack.

## Why Codex?

This project originally used ChatGPT scheduled tasks for the editorial workflow and switched to Codex after repeated failures in testing. Runs triggered at inconsistent times. Some retrieved the research export from Google Drive, but the tasks repeatedly stopped before completing the research, writing, and document delivery. Some runs reported completion without delivering the requested Google Doc. The failures persisted with a three-instruction prompt to read the export, write a brief, and save it. The underlying cause remains undetermined.

Codex completed both the basic and comprehensive editorial tests using the same research material and Google Drive setup. We recommend Codex automations and advise against using ChatGPT scheduled tasks for this workflow. The recurring Codex automation is configured and undergoing production validation.

## The dedicated inbox method

A dedicated email account serves as a topic-specific research hub. Subscribe to relevant newsletters, configure Google Alerts, and direct other research sources into a single inbox.

By intentionally curating what enters the inbox, you establish the editorial foundation for your publication. The LLM supplements that foundation with independent research, synthesis, writing, and fact-checking.

This separates source curation from editorial production while allowing both to evolve independently.

## How it works

Apps Script filters email, verifies research exports, records progress in Script Properties, and cleans up research after verifying approval. Codex makes the editorial decisions and delivers the brief. The Approved folder is the handoff to a reader or an optional external publisher.

```mermaid
flowchart TD
    Gmail["Gmail · Alerts and newsletters"] --> Script["Google Apps Script"]
    Script --> Research["Research folder · Google Drive"]
    Research --> Codex["Codex automation · Research, write, and fact-check"]
    Codex --> Approved["Approved folder · Native Google Docs"]
    Approved --> Publisher["Optional publisher"]
    Script -.-> Cleanup["Apps Script · Research cleanup"]
    Approved -. Verify approval .-> Cleanup
```

## 1. Prepare the accounts and test folders

- Use a Google account with Gmail, Drive, Docs, and Apps Script. A dedicated research mailbox is recommended because exports contain plain-text email bodies and Gmail thread links.
- Use a Codex account or workspace with automations, public web research, and Google Drive actions that can read research files and create, edit, and move native Google Docs.
- In the dedicated account's My Drive, create separate private folders named **Research Test** and **Approved Test**. Copy each folder ID from the part after `/folders/` in its URL. Keep folder access restricted to the people and accounts involved.
- Send Google Alerts, newsletters, or other selected research to the dedicated inbox. Choose sources that serve your topic and audience.

## 2. Install and authorize Apps Script

Create a standalone project at [script.google.com](https://script.google.com/) while signed in to the dedicated account. Replace the contents of `Code.gs` with [apps-script.js](apps-script.js). Customize the settings at the top of your copy. Start with the test folder IDs.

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

## 3. Prepare the Codex editorial prompt

Connect the Google Drive plugin in Codex using an account that can read **Research Test** and create, edit, and move native Google Docs into **Approved Test**. Confirm that Codex can also open public sources for independent research. [Google Drive app setup](https://help.openai.com/en/articles/10929079-google-drive-app-and-setup-in-chatgpt)

Make a private copy of [editorial-prompt.md](editorial-prompt.md). Fill in the Google account, test folder IDs, audience, topic, and related topics. Customize the editorial priorities and exclusions for your publication. Use the same time zone in Apps Script, the prompt, and the automation schedule.

Keep the edition filenames, approval prefix, and Markdown markers aligned with the script. The approved handoff includes the matching edition, correction count, Title, TL;DR, approval line with the actual Google Doc ID and UTC timestamp, and a literal Markdown body with numbered source notes. [See a complete example](example-brief.md).

## 4. Test the editorial workflow

1. Send a test email with a distinctive subject and a relevant public source link. Send a second message with the subject `llm news brief test` to check filtering. Include enough genuine public material to support an edition.
2. Wait for an export window, or temporarily set one window around your local test time and run `runAutomation` in the editor. Check **Executions** and confirm that **Research Test** contains the expected `Research - YYYY-MM-DD-morning.txt` or `Research - YYYY-MM-DD-evening.txt`. Verify the included and excluded messages. A second run in the same window should leave one export.
3. Ask Codex to schedule a one-time automation after the export is available. Give it the test edition's date and designation, the **Research Test** and **Approved Test** folder links, and start with three instructions.

   1. Read the research export.
   2. Write a news brief.
   3. Save the completed brief as a native Google Doc in **Approved Test**.

4. Open the saved Doc in **Approved Test**. After the basic test succeeds, verify that the export is still in **Research Test**, then schedule another one-time run using the comprehensive editorial prompt. Verify that the run reads the matching export, opens the sources, and delivers the approved Doc. Check the title, approval record with the actual Doc ID and UTC timestamp, literal Markdown, and numbered source notes.
5. After the configured cleanup delay and a successful Apps Script run, verify that the research file moves to Drive Trash and the approved Doc stays in **Approved Test**. Restore any temporary export settings when you finish.

## 5. Schedule the Codex automation

In the desktop app, ask Codex to create one recurring automation that runs twice daily. Use the customized editorial prompt and tell Codex to use each occurrence's scheduled time to select the morning or evening edition and its date, even if the run starts late. Review the saved prompt and confirm the schedule includes both times in **Scheduled**. [Scheduling in Codex](https://developers.openai.com/codex/app/automations)

| Edition | Google Apps Script export window opens | Codex editorial automation |
| --- | --- | --- |
| Morning | 7:50 AM | 8:00 AM |
| Evening | 6:50 PM | 7:00 PM |

This example uses Eastern Time (`America/New_York`). The Apps Script trigger checks for work every five minutes. Customize both schedules to fit your publication, and adjust the buffer based on when exports actually arrive.

After the scheduled tests pass, disable the test Apps Script trigger. Create private **Research** and **Approved** folders and install a fresh Apps Script project with their IDs so production starts with its own export checkpoints. Set the production folder IDs in the recurring automation's prompt, then open the Docs in **Approved** to verify the first few scheduled runs.

## Failure recovery

| Symptom | What to check |
| --- | --- |
| No research file | Check **Executions**, the installing Google account, folder access, the trigger, and the configured time zone and windows. Retry `runAutomation` within the window after correcting the issue. |
| An export window was missed | The next export searches from the last successful checkpoint. Check `INITIAL_LOOKBACK` if there has never been a successful export. Older research exports still in Research can extend the search window. |
| Unexpected existing research file | Inspect the named file and the execution log. Retain any useful research before moving a conflicting or incomplete file out of Research. Retry within the window or allow the next edition to collect the backlog. |
| Codex cannot read the export or save the Doc | Check the automation's connected account, folder permissions, and pending approvals. Once access works, rerun the intended edition with its original date and designation. Check Approved yourself before retrying an ambiguous delivery. |
| Research stays in Drive | Check the cleanup delay, the exact native Doc name, matching edition metadata, its actual Doc ID in the approval line, Markdown markers, and permission to move files to Trash. An edition withheld by the editor has no approval. |

The script records `LAST_SUCCESSFUL_EXPORT` and `LAST_EDITION` in Script Properties. It advances them after verifying the Drive export and saving its range metadata. On retry it can recognize an existing export with valid metadata. Cleanup can also trash older exports whose complete research range was carried into an approved edition, once each file is old enough.

## Optional website publishing

An external publisher can read native Docs from Approved, extract the literal Markdown between the markers, and copy Title and TL;DR into its own publication metadata. The publisher owns validation, duplicate prevention, publication timestamps, disclosures, website updates, and distribution. For example, Subway Alumni uses the Google Doc ID to identify a publication across retries and keeps published editions in a Markdown archive. This repository provides the Docs handoff.

## Costs, quotas, and limitations

- The workflow requires no separately purchased LLM API credits or additional hosting. Codex access and usage limits depend on your ChatGPT subscription or workspace. [Codex plans and limits](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan)
- Google applies Apps Script quotas for Gmail and Drive operations, execution time, and trigger runtime. Large inboxes and backlogs may exceed these limits. Keep the inbox focused and tailor the initial lookback and filters to the volume. [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas)
- The filter is a starting point. Review the material your mailbox receives and keep folder IDs, account details, and research in your private setup.
- AI review can miss facts, context, or stories. Use the source notes to verify reporting and decide how you will handle reader corrections.
- The script is a generalized template. Validate it with your own Google account and Codex automations before relying on it for a publication.

[MIT License](LICENSE)
