# Designing Trace for interrupted use

### The problem

A person preparing for an appointment may remember a difficult morning but struggle to describe when it began, how often it happened or which days are missing from memory. A diary can help, provided using it is manageable during pain or fatigue.

### What everyday use exposed

The original daily form bundled different questions together. A stiffness answer about this morning could sit beside a fatigue score about the whole day. Returning after lunch risked changing the meaning of the earlier entry. A single duration field was hard to answer while a symptom was still happening. A fixed list also made unrelated questions compete for attention.

### Three design changes

First, Trace separated repeatable check-ins from one reflection per day. An episode can remain open across days. The person can update it and record its end later. Brief mode, shortcuts and local drafts keep common tasks short.

Next, a symptom library put the choice of what to ask in the user's hands. A walking-distance question, for example, can appear in a quick log or a daily reflection. A unit change creates a new definition. Existing answers retain their wording, scale and unit even after the symptom is archived.

Finally, Insights and the appointment report began reading the same grouped observations. Selecting one series at a time avoids putting every possible chart on a phone. A concise report is the default. The person can include charts, questions, treatment details or individual notes after reviewing the preview.

### Engineering trade-offs

IndexedDB works offline and keeps the journal within its browser profile. There is no account-based recovery. An explicit export, a preview of changes and a fresh-profile restoration test are essential parts of that choice. A service worker caches the application files separately. A cache update cannot roll back a changed database.

A day's average and an average of individual answers answer different questions. If ten observations on Monday are 2 and one on Wednesday is 10, the reading mean is 2.73 while the two daily means average to 6. Tuesday remains unobserved. Trace exposes both methods and the coverage. Neither establishes a health outcome.

### How the decisions were tested

Disposable browsers ran older builds, stored synthetic histories, upgraded and compared the exported stores. Tests exercised draft conflicts, transaction failures and incompatible definitions. A synthetic multi-year journal showed why History should render a page of entries at a time. Print review exposed repeated statistics and a question stranded on its own page. The revised layout moves questions near the summary and separates chart selection from raw records.

### Lessons

A missing value is a product decision as much as a database concern. Stable identity needs to survive a rename. Saving work on every change also creates a concurrency problem when two tabs edit the same field. Most importantly, a passing unit test cannot show whether a report fits on paper or a control is reachable with a phone keyboard. The release checklist keeps those checks distinct.
