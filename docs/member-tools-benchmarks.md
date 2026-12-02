# Member tools: benchmarks and what we adopted

For each member tool, this note lists the leading products it was compared with, the features we
took from them, and why. We also list what we left out on purpose. The goal is for every tool to
match what students already expect from the best apps, sized for IBA RU and without new paid
services.

## Launcher (Tools button)

**Benchmarks:**
- Material Design speed dial (floating action button).
- Path's radial menu.
- Radial hotbars in games.

**Adopted:**
- A floating Tools button at the bottom right, within thumb reach on phones.
- Seven tools fan out in a full circle around a centre close button, each in its own colour.
- A label under every bubble, because icons alone are ambiguous.
- Keyboard support: Esc closes, the arrow keys move between tools, Enter opens one.
- Reduced motion is respected.
- Very small screens get a grid instead of the ring.

**Why:** a full circle keeps seven 56 px targets apart on a phone. A quarter arc would make them overlap.

## CGPA planner

**Benchmarks:**
- Pearson and university GPA projection tools.
- Common "what do I need on the final" grade calculators.

**Adopted:**
- **Target plan** (already built): the GPA you need each semester to reach a target CGPA.
- **Course grade calculator**: enter weighted parts (attendance, class tests, mid-term, final; all editable).
  - It shows your pace so far.
  - It shows the score you need in the remaining parts for each letter grade, using the IBA RU scale, marked as secured, reachable or out of reach.
- **Retake what-if**: the new CGPA after replacing one course grade.

**Left out:** dean's-list milestones, because IBA RU has no published thresholds.

## Trackers

**Benchmarks:**
- Huntr and Teal (job-search pipelines).
- Todoist (dated task lists).

**Adopted:**
- A **board view** (kanban) with one column per stage. It is the default for job and internship trackers. Cards move with arrow buttons, which work on phones where drag and drop is fragile.
- **Pipeline metrics** in the style of Huntr: applied, response rate, interview rate, offers.
- **List view grouped by date**: Overdue, Today, Next 7 days, Later, No date, Done.
- A progress bar in the header.

**Left out:** contacts and notes per card. These need schema changes and can follow later.

## Ask an alumnus

**Benchmarks:**
- ADPList.
- MentorCruise.

**Adopted:**
- **Sector filter chips** worked out from each alumnus's current role (banking, FMCG, telecom and tech, and others).
- A batch filter and a "currently working" toggle.
- People with a current role are listed first.
- A **guided request template** in the ADPList style: who you are, your specific question, what you have tried, and a time frame.
- A word count that warns when a message gets long.

**Left out:** ratings and reviews. With a small, known community, these would add friction and risk.

## Opportunities

**Benchmarks:**
- Handshake.
- LinkedIn Jobs.

**Adopted:**
- Keyword search, a location filter, and sorting by newest or by deadline.
- **Save** posts, with a Saved tab.
- **Hide** posts you are not interested in, with an undo.
- "New" and "Closing soon" badges.
- One tap to add a post to your application tracker (already built).

**Note:** saved and hidden posts are stored on the device, so no new table is needed.

## CV builder

**Benchmarks:**
- Rezi.
- Enhancv.
- Jobscan's resume guidance.

**Adopted:**
- **Five ATS-safe designs.** All are one column with real text and standard headings.
- **A live content score** that updates as you type.
  - Section checks: contact details, LinkedIn, summary length, dates, skills, one-page word count.
  - Per-bullet advice: weak openers, a missing number or result, pronouns, filler phrases, and bullets that are too long or too short.
  - A list of strong action verbs.

## ATS checker

**Benchmark:** Jobscan.

**Adopted:**
- An **instant match report that runs on the device**, with no API key needed.
- A weighted match rate, with a 75% target. The weights are:
  - hard skills 50%
  - job title 15%
  - soft skills 15%
  - other keywords 20%
- Missing hard skills.
- Searchability checks: contact details, section headings, dates.
- Recruiter tips: measurable results, words to avoid, length.
- The Gemini AI review stays available as an optional extra.

## Cover page

**Benchmarks:**
- University cover page generators.
- Common assignment cover formats.

**Adopted:**
- Templates for individual and group reports, with group members and IDs.
- Six standard backgrounds, or upload your own design.
- An optional subtitle and word count.
- An optional **declaration of originality** with signature and date lines.
- Download as PDF from anywhere on the page.

**Pending:** the official IBA RU formats will replace the placeholder templates when they arrive.

## Sources

- Jobscan: https://www.jobscan.co
- Huntr: https://huntr.co
- Teal: https://www.tealhq.com
- ADPList: https://adplist.org
- MentorCruise: https://mentorcruise.com
- Rezi: https://www.rezi.ai
- Enhancv: https://enhancv.com
- Handshake: https://joinhandshake.com
- Material Design, floating action button: https://m3.material.io/components/floating-action-button
