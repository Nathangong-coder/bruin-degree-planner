# Bruin degree planner and Staggr

Two student tools. Neither is affiliated with UCLA or any other school.

| Folder | What it is |
|---|---|
| `docs/` | **Bruin degree planner**, a website that turns a DARS audit or transcript into a plan by quarter, in priority order. |
| `store/` | Text and images for the Chrome Web Store listing. |
| `extension/` | **Staggr**, a Chrome extension for students at any school. It warns when a class overlaps your schedule. |

## Degree planner

**Live site:** https://nathangong-coder.github.io/bruin-degree-planner/

- **Record:** drop in a DARS audit or transcript (PDF, saved page or text), or type classes in.
- **Degree:** Economics, Business Economics, Applied Math and Math/Economics are built in. For other UCLA majors, use a what-if audit. For any other school, paste the requirements.
- **One page:** the Plan page shows every quarter at the top, and the one you open below it with its classes, sections and week. Colors show what to take first.
- **Sections:** for the quarter being enrolled, "Suggest sections" picks a lecture and its discussion or lab for each class, for both First choice and Backup. It avoids clashes, clubs, full sections and hours you rule out. Change any pick from its menu, or tick "I'm enrolled in this" to keep it fixed.
- **Life outside class:** add clubs and work, or import weekly events from Google Calendar's export.
- **Programs:** adds to-dos and known classes for things like the value investing program.

Files are read in the browser and never uploaded. Plans stay in the browser. Copy the plan code under Profile to back one up. DARS and your counselor have the final word.

Plain HTML, CSS and JavaScript with no build step. Run it with `python3 -m http.server -d docs`.

**Section times and seats** come from UCLA's public Schedule of Classes, saved in `docs/sections.js`. Seats are only as fresh as that file, and the page shows its date. To refresh it, or load the next quarter:

```
node tools/sections.mjs 27W              # the usual classes
node tools/sections.mjs 27W "MATH 32B"   # only these
```

**Professor notes** are encrypted in `docs/locked.js` and need a passcode. The readable copy stays in `private/`, which git ignores. To change the passcode or the notes, edit `private/professors.js` and run:

```
PASSCODE="a long new passcode" node tools/lock.mjs
```

**Put it online:** in the repository, open Settings, then Pages. Choose "Deploy from a branch", pick `main` and `/docs`, and save.

## Staggr

**Install it**
1. Download this repository (Code, Download ZIP) and unzip it.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click "Load unpacked" and choose the `extension` folder.

**Use it**
1. Open your class schedule on your school's site, in list view if there is one, and click the extension. Enrolled and waitlisted classes go under Current classes, and planned ones under Planned classes. Tick "Check this site automatically" to keep them up to date.
   If Staggr isn't sure the classes are yours, it asks first. If nothing fills in, use "Add classes from this page", or type one in, like `MATH 32B MWF 9:00-9:50 AM`.
2. Add Backup plans if you want them. Add clubs and work too, by hand or from a calendar file.
3. On your registration site, tick "Check this site automatically". Conflicting classes get marked, and you get a warning when you tick one or press Add or Enroll.

**How it reads a schedule:** `ucla.js` reads MyUCLA's Class Planner. `any.js` reads other schools by following the text on the page: a course code, a status such as Registered or Waitlisted, then days and times. A class without a status of its own is never added without asking. It's tested on made-up pages laid out like Banner, PeopleSoft, Workday and Colleague, so a school that has changed its pages a lot may still need a fix.

If a schedule can't be read, the popup offers "Copy a report". It copies the text around the class times, with emails and long numbers hidden. It can still include your name, so read it before you share it.

If another page can't be read, select the days and times, right-click, and choose "Check selected class times".

**What it won't do**
- It never enrolls, drops, clicks or blocks anything.
- It runs only on sites you turn on, or when you click it.
- Your schedule stays in the browser. There's no account and no tracking.

**Limits**
- It needs days and times as text. It can't read images or calendar grids that show position only.
- It doesn't look at dates, so two half-term classes can be flagged even if they never meet in the same weeks.
- It doesn't check exams or travel time.
- Keep one term per semester or quarter, and switch terms at the top of the popup.

PDF reading uses [PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0), included in `docs/vendor`.

## Tests

```
node tests/core.test.js
node tests/parse.test.js
node tests/pick.test.js
python3 tests/browser_test.py   # needs playwright and Chrome for Testing
python3 tests/planner_test.py   # reads a made-up MyUCLA planner page
python3 tests/school_test.py    # schedules at other schools, and pages that must be left alone
python3 tests/site_test.py
```

`.claude/skills` holds the design skills used on this project: jack-design, impeccable and frontend-design.
