# Module: `clients`

- **Assigned Endpoints:** Client subtype profile and registration creation
- **Owned Database Tables:** dbo.Client
- **Rules:** Public registration creates UserAccount (Active) + Client atomically, with no administrator approval. No clientType column exists.
