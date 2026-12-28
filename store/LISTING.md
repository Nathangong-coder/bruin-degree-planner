# Chrome Web Store listing

The same text with copy buttons: https://nathangong-coder.github.io/bruin-degree-planner/store-listing.html

**Upload:** a zip of the `extension` folder's contents, with `manifest.json` at the top level.

## Privacy practices tab

**Item name (from the zip, so you don't type it)**

Staggr: Class Conflict Checker

**Single purpose description**

Staggr has one purpose: to warn students when a class shown on their registration page overlaps the schedule they saved in the extension.

**activeTab justification**

When the student clicks the extension or its right-click option, activeTab lets it read the class days and times on the page they're viewing. It uses them to find conflicts and to add the student's classes to their saved schedule. It has no access to the page until the student acts.

**contextMenus justification**

Adds one right-click option, "Check selected class times". Students use it to check a class time they've highlighted on pages the extension can't read by itself.

**scripting justification**

Runs the extension's own packaged scripts on the page to find class times and show conflict warnings beside them. It runs only when the student clicks the extension or on sites where they turned on automatic checking.

**storage justification**

Saves the classes, backup plans, weekly commitments and terms the student enters or the extension reads from their class schedule, so they can be compared with class times later. Everything stays in the student's browser.

**Host permission justification (only if asked)**

Every school uses a different registration site, so the extension can't list them ahead of time. Access is optional and off by default. The student grants it one site at a time by turning on "Check this site automatically", and can turn it off the same way.

**Privacy policy link**

https://nathangong-coder.github.io/bruin-degree-planner/staggr-privacy.html

**Remote code:** No.

**Data usage:** Website content. Read the certifications before ticking them.

## Store listing tab

**Description**

```
Staggr warns you before you register for a class that overlaps your schedule.

Open your class schedule and Staggr fills in your current, waitlisted and planned classes. It reads MyUCLA's Class Planner and is built for the registration systems many schools share, like Banner, PeopleSoft, Workday and Colleague. If it isn't sure the classes are yours, it asks first. Then add backup plans and anything outside class, like clubs or work. On your school's registration page, Staggr marks the sections that conflict and warns you again when you press Add or Enroll.

WHAT IT DOES
• Checks lectures, discussions and labs
• Compares against your current classes, planned classes and backup plans
• Includes clubs, jobs and practice, typed in or imported from a calendar file
• Keeps a separate schedule for each term
• Lets you select any class time on a page and right-click to check it

HOW TO START
1. Open your class schedule on your school's site, in list view if there is one, and click Staggr. Your classes fill in.
2. If they don't, choose "Add classes from this page", or type one in, like MATH 32B MWF 9:00-9:50 AM.
3. On your registration page, turn on "Check this site automatically".

GOOD TO KNOW
• It only warns you. It never enrolls you, drops a class or blocks a button.
• It reads class times written as text, so it isn't tied to one school. It can't read calendar grids that don't write out the times.
• It doesn't check exam times or travel time between classes.

PRIVACY
Your schedule stays in your browser. There's no account, no ads and no tracking.

Staggr is a student project and isn't affiliated with any university.
```

**Category:** Education

**Language:** English

**Images:** the four `store/screenshot-*.png` files in order, and `store/promo-440x280.png`
