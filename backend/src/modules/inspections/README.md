# Module: `inspections`

- **Assigned Endpoints:** ENG-006, ENG-007, ADM-006
- **Owned Database Tables:** dbo.SiteInspection, dbo.WorkRequestSiteInspection
- **Rules:** A client can book an inspection before a project exists, so `P_ID`, the engineer, the assignment date and the cost are empty until an administrator schedules it.
