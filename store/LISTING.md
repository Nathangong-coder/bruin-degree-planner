# Chrome Web Store listing

Copy each part into the matching field.

**Upload:** a zip of the `extension` folder's contents, with `manifest.json` at the top level.

## Store listing tab
**Description**

Class Clash warns you before you register for a class that overlaps your schedule.

Add the classes you're registered for, your current plan, your backup plans, and anything outside class like clubs or work. On your school's registration page, Class Clash marks every section that conflicts and warns you again when you press Add or Enroll.

- Works from the class times written on the page, so it isn't tied to one school
- Checks lectures, discussions and labs
- Keeps a separate schedule for each term
- Imports weekly events from a calendar file
- Only warns you. It never enrolls, drops or blocks anything

Your schedule stays in your browser. There's no account and no tracking.

**Category:** Education
**Language:** English
**Icon:** `extension/icons/128.png`
**Screenshots:** `store/screenshot-1-warnings.png`, `store/screenshot-2-schedule.png`
**Small promo tile:** `store/promo-440x280.png`

## Privacy tab
**Single purpose:** Warn students when a class on their registration page overlaps their saved schedule.

**Permission reasons**
- storage: Saves the student's schedule in their browser.
- activeTab: Reads class times on the current page when the student clicks the extension.
- scripting: Runs the checker and shows warnings on the page.
- contextMenus: Adds "Check selected class times" to the right-click menu.
- Host permissions (optional): Registration sites differ by school, so the student chooses which sites are checked automatically. None are on by default.

**Remote code:** No.

**Data use:** The extension handles website content (class times) and the schedule a student types in. Both stay on the device. Check these against the form's own wording before you certify them.

**Privacy policy:** https://nathangong-coder.github.io/bruin-degree-planner/class-clash-privacy.html
