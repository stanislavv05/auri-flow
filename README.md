# Auri Flow

A day planner for Apple Silicon Macs. See overdue reminders alongside today's tasks, start a focus timer, and review how your week went. Keep tasks on your Mac or connect Apple Reminders.

![Auri Flow showing the Today view with sample tasks, habits and a focus timer](docs/today.jpg)

## Try it

Build from source on macOS 14 or later with Swift 6, the Xcode command line tools and Node.js (tested with Node 24). The build uses a bundled set of icons and needs no package install.

```sh
git clone https://github.com/stanislavv05/auri-flow.git
cd auri-flow
node src/build.cjs
bash native/build.sh
open "./Auri Flow.app"
```

This creates a locally signed app in the project folder. It does not install a system-wide copy. To try it without connecting an account, decline Reminders access and create a task in **On My Mac**.

## Plan a day

- Press **⌘N** to add a task. Pick a list, date and optional time estimate.
- Open **Today** with **⌘1** and start a 25-minute focus session from a task.
- Use **Progress** with **⌘2** to track skills and habits. Choose Summit, Orbit or Crystal.
- Open **Insights** with **⌘3** to compare weeks. Time totals reflect estimates.
- Switch between English and Russian in the sidebar. Animations respect Reduce Motion.

[Руководство на русском](Start.md)

## Data and privacy

**Edits to Apple lists change real reminders.** Only grant access if you want to use those lists. Apple handles synchronization for connected accounts. Use a disposable list when testing. Complex alerts are best managed in Apple Reminders.

Local tasks, estimates, skills, habits, preferences and timer state stay on the Mac in `~/Library/Application Support/Auri Flow Community`. These details do not sync to an iPhone. The app has no analytics service or account backend.

## Development

Swift and AppKit host an offline WebKit interface. The [bridge](native/Bridge.swift) connects the [task model](src/model.js) to [local storage](native/Storage.swift) and [EventKit](native/Reminders.swift).

Run `bash verify.sh` in a logged-in Mac desktop session with Python 3 available. It builds the app and checks dates, reminder edits against a mock store, recovery after relaunch, keyboard and pointer interactions, and motion settings. It generates sample screenshots under `shots/`. The suite does not verify live iCloud sync.

For a bug report, include the macOS version, steps to reproduce, and expected and actual behavior. Use fictional tasks and remove personal information before sharing screenshots.

## License

Auri Flow is available under the [MIT license](LICENSE). The bundled icon subset is from Lucide 1.8.0 and retains [its own license notices](assets/Lucide-LICENSE.txt).
