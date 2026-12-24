# Module: `material-transfers`

- **Assigned Endpoints:** ENG-012, ADM-010, ADM-011
- **Owned Database Tables:** dbo.MaterialTransfer, dbo.TransferringDetails, dbo.TransferredMaterials
- **Rules:** Only 3 routes: Warehouse -> Project, Project -> Warehouse, Project -> Project (at most one warehouse). No warehouse-to-warehouse or supplier delivery.
