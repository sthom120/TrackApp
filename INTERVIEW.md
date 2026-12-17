# Trace interview guide

**How would you describe the application in a minute?**

Trace is a configurable personal journal built with React. A person chooses questions, records current observations or daily reflections and reviews descriptive summaries before appointments. Dexie stores the journal in IndexedDB. A service worker keeps the interface available offline. The application can run without a server-side patient database.

**What is a transaction?**

Several database operations succeed together or fail together. Saving an entry and removing its draft belong together. If a write fails, losing the only draft would be worse than asking the person to retry. Import also checks the preview again under a write lock.

**How do migrations differ from backups?**

A schema describes the browser's stores and indexes. Dexie upgrades them in place. A JSON format describes how data moves between installations. Schema 5 added observations to schema 4. Format 4 added new record shapes without needing another store. Test both an upgrade and a restore from an older file.

**Why store snapshots?**

A question's current wording can change. Its snapshot records the definition used when answering. Changing distance from kilometres to metres creates a different version. Even identical labels cannot justify averaging different units.

**How do React and Dexie work together?**

React renders state. A live query refreshes it when stored rows change. An editor uses an explicit draft and checks the original record revision on save. A memoised analytics index groups answers when entries change. Local selection changes can reuse that index.

**What is the difference between an event and an observation?**

An episode is one occurrence. Three severity updates are three readings within that episode. Ongoing records have no known final duration. An answer of zero is a real observation. A blank contributes no numerical value.

**How would you explain performance?**

Measure an actual task from input to the next rendered frame. State the device, dataset, sample count and what was already loaded. A lazy module reduces startup JavaScript. A paged list limits DOM nodes, although the full dataset still occupies memory. Cached desktop results cannot predict phone startup time.

**What makes an update safe?**

The build hashes application assets. Installation must cache the complete set before activation. The waiting worker can be accepted after editing finishes. Browser database upgrades are a separate risk. Preserve a verified old backup and prefer a corrective release when an old client cannot read the new schema.

**How would you test it?**

Calculate small examples by hand. Exercise real forms, reload during a draft, try stale edits, import conflicting data and compare every restored store. Take the browser offline before opening Insights. Inspect generated pages visually. Follow automated accessibility checks with actual keyboard, screen-reader and phone tests.

**What would you improve next?**

Measure memory and startup on a low-end phone, especially with long histories. Use those results to decide whether date-indexed queries justify more complex caching and migrations.
