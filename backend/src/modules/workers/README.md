# Module: `workers`

- **Assigned Endpoints:** ENG-005, WRK-001 / WRK-002
- **Owned Database Tables:** dbo.Worker (assignment/self-view)
- **Rules:** Single nullable Task_ID (0..1); Wavailability governs new assignment only. Deactivating a worker is in the `users` module.
