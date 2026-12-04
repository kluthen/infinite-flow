---
id: rule_outdated_tab_reads_what_it_can
status: STABLE
dependents:
  - [[entity_my_instrument_record]]
  - [[module_database_upgrade_step_loading]]
  - [[module_kept_session_codec]]
  - [[module_kept_session_reach]]
  - [[module_on_device_database]]
type: RULE
version: 0.2
human_name: An Outdated Tab Reads What It Can
parents:
  - [[rule_outdated_tab_stops_saving]]
layer: BUSINESS
priority: 1
tags: [v3, release-v3.0, storage]
---

# An Outdated Tab Reads What It Can

## INTENT
Let an old open tab show what it can of the kept data without misreading what a newer version wrote.

## THE RULE / LOGIC
From v3.0, a tab running an older version of the app than the one that wrote the saved data reads what it can of that data. Records written by the newer version are left unread. A kept session saved by the newer version is listed as such in the list of kept sessions and does not open.

One exception: a session kept by v4.0 stays at the data version v3.4 writes (5), its body holding one more key, `accompaniment`. A v3.4 tab left open beside v4.0 therefore cannot tell that a newer version saved it: it lists it as one of its own kept sessions, not as one saved by a newer version, and reads it as damaged when the player opens it.

## TECHNICAL INTERFACE
An outdated tab reads only the records its own version understands; a kept session written by a newer version is listed, marked as such, and cannot be opened. The exception: a v3.4 tab reads a session v4.0 kept, at the same data version 5 with the body's added `accompaniment` key, as one of its own, and as damaged when it opens it.

## EXPECTATION
- In a tab opened by an older version, records written by a newer version are not read.
- A kept session saved by a newer version appears in the list of kept sessions, marked as such, and does not open.
- The exception: in a v3.4 tab open beside v4.0, a session v4.0 kept is listed unmarked and is read as damaged when opened.
