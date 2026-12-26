# Offline verification of a demo export

Use Node 24. No installation or network connection is required for the checker.
Run node check-totals.mjs 1 sample-08-r1.json totals-r1.json in this folder, substituting your actual revision and saved file paths. Omit the final file to print recomputed totals. A failure exits with code 1.

The full evidence includes the supplier sheets. Keep it local. The small file has no signatures, can be copied or changed, and is not proof on its own. Compare against trusted full evidence and an independently selected revision. This checker validates signed demo records and derived counts. It cannot prove physical delivery, verify the model ran, authorize payment or identify the newest revision in a live system.

Use Compare saved evidence on a report to inspect an original full JSON export against the current view. The saved and current signed sheets are rechecked using the demo keys in this build. The selected box, filename and tool route are not signed facts. The comparison always uses the current box. Files must be unmodified original exports, including formatting. Documents do not prove physical delivery.
