# Database rules

Read the [shared rules](../AGENTS.md), [import guide](README.md) and [testing guide](../handbook/testing.md). For changes to the word list or public search interface, check the [shared contracts](../contracts/README.md).

1. Confirm the target before running SQL. Develop against an isolated test database. Keep production credentials and connection strings out of examples, PR checks and logs.
2. `import.psql` creates a fresh schema. Handle upgrades to existing installations separately. Include the starting version, ordered changes, checks and rollback plan in the PR.
3. Preserve the private schema, row-level security and least privilege. Test access as a client role. The web app should need only the publishable key and public search function.
4. For word list changes, verify selection criteria, sorting, checksums and offset bounds. Both `02-kontroll.sql` and `03-sok.sql` depend on the dataset size.
5. For interface changes, show before and after examples and coordinate with the web owner. Browsers may cache older clients. Test both versions before switching.

Record the data version and verification results. Keep private datasets and backups outside the checkout. Merging code does not update Supabase automatically.
