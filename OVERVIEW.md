FanFrame adds dark and light themes, a compact sidebar and reading controls to Paseo. On desktop and web, xHighLight adjusts the contrast of assistant text, highlights numbers and versions, and aligns code with the surrounding text. The reader processes rendered messages and tool summaries on your device.

## Setup

Use Paseo 0.17.0 or later. Choose FanFrame Dark or FanFrame Light in Settings → Appearance. In Settings → Sidebar, choose Status · By Project with Progress. Edit the project in the host's Projects settings to change its icon. Enable Moonphase 0.3.2 or later (requires Paseo 0.21.5+) on the workspace host to show progress for tracked projects. In Settings → Plugins → FanFrame, click the xHighLight wordmark to switch the reader on or off. Preview typography, colors and backgrounds before choosing a reading style. No additional account, token or software is required.

The themes, project view, question cards and attachment timeline items also work on native mobile clients. The reader, three-column menu styling and interactive chart frames require desktop or web. The reader settings are in Chinese.

## Controls and data access

- **Sidebar and preferences.** The sidebar reads workspace and project status and offers rename, pin and archive actions. Filters and ordering use device settings. Visual preferences use browser local storage.
- **Questions and files.** Confirming an answer sends it as a message. The composer accepts up to six attachments of up to 50 MiB each. Images are compressed by default, with an original-quality option. Paseo sends messages and attachments to the selected agent provider.
- **Host storage.** Transfers use the host's FanFrame cache under `plugin-data/paseo-fanframe/shared-files` in the Paseo home. Cleanup runs by age and count. Older image cards can still read `shared-images`. Compatible hosts also copy sent images into Paseo's uploads directory for chat history. Older hosts use inline images and a preview card. Treat the cache as shared by clients with access to that host.
- **Media and file links.** Media blocks in replies can automatically load supported files from the conversation workspace. The host checks resolved paths, extensions and sizes. The client caches previews in memory and IndexedDB. You can add directories or allow all paths per host. All-path access is off by default. A separate option, also off by default, opens clicked local links with the host's system application using the same directory rules. Recognized executable and script types are revealed in their folder.
- **Charts.** FanFrame adds guidance and the `fanframe_visualize` tool to agent sessions. The provider receives the instructions and tool results. FanFrame checks recent replies for placement markers and can append a card to the timeline. Generated HTML and scripts run in a sandboxed frame with a restrictive content security policy and no host API. Large cards may become unavailable after the host cache clears.
