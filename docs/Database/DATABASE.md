# WASLA database reference

The database runs on PostgreSQL. The table names and columns follow the original design in [schema.txt](../../schema.txt), and the diagrams are in [Entities](../diagrams/Entities.drawio.svg), [ER](../diagrams/ER.drawio.svg) and [Schema](../diagrams/Schema.drawio.svg).

## Schemas

| Schema | Contents |
| --- | --- |
| `dbo` | The 29 tables of the design |
| `auth` | `Session`: who is signed in |
| `portal` | `supplier_catalog`: a supplier's saved prices |

## `dbo` in numbers

| Item | Count |
| --- | --- |
| Tables | 29 |
| Columns | 149 (22 accept NULL) |
| Primary keys | 29 (7 composite) |
| Foreign keys | 46, all `NO ACTION` on delete and update |
| CHECK constraints | 24 |
| UNIQUE constraints | 1 |
| Auto-generated keys | 13 |
| Column defaults | 4 |

## Conventions

- Names keep their capital letters, so SQL needs double quotes: `SELECT "Uemail" FROM dbo."UserAccount";`
- Constraint names start with `PK_`, `FK_`, `CK_` or `UQ_`.
- Column prefixes show the table: `U` for UserAccount, `P` for Project, `W` for Worker, and so on.
- `timestamp(0)` columns have no time zone and are stored in UTC.
- Totals and surplus quantities are calculated when they are read, not stored.

## Users

Every account is one row in `UserAccount` and one row in exactly one of `Administrator`, `Engineer`, `Client`, `Supplier` or `Worker`, with the same `User_ID`. The database does not stop one account from having two types; the application does.

`Uacc_status` is `Pending`, `Active` or `Inactive`. Only `Active` accounts can sign in. `Administrator.Atitle` is `Super Admin`, `General Admin` or `Material Admin`. Passwords are stored as scrypt hashes.

## Migrations

| File in `backend/drizzle/` | Change |
| --- | --- |
| `0000_initial_wasla.sql` | Creates the 29 tables |
| `0001_auth_sessions.sql` | Creates `auth."Session"` |
| `0002_client_payments.sql` | `Payment.Supplier_offer_id` accepts NULL, for client payments |
| `0003_payment_admin_optional.sql` | `Payment.Admin_id` accepts NULL, until an administrator decides |
| `0004_admin_types.sql` | Gives every administrator one of the three titles |
| `0005_client_inspection_booking.sql` | Four `SiteInspection` columns accept NULL, so a client can book before a project exists |
| `0006_drop_admin_department.sql` | Removes the administrator's department |
| `0007_drop_supplier_rating.sql` | Removes the supplier's rating |
| `0008_performance_indexes.sql` | Adds 37 indexes for the lists and lookups the site runs most |

`portal.supplier_catalog` is created by `backend/scripts/preview-catalog.sql`.

## Tables

### `dbo."Administrator"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `User_ID` | integer | no |  |
| `Atitle` | varchar(100) | no |  |
| `Asalary` | numeric(18, 2) | no |  |

- `PK_Administrator`: `PRIMARY KEY ("User_ID")`
- `FK_Administrator_UserAccount`: `FOREIGN KEY ("User_ID") REFERENCES dbo."UserAccount"("User_ID")`
- `CK_Administrator_Salary`: `CHECK (("Asalary" >= 0))`

### `dbo."Client"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `User_ID` | integer | no |  |
| `Caddress` | varchar(500) | no |  |

- `PK_Client`: `PRIMARY KEY ("User_ID")`
- `FK_Client_UserAccount`: `FOREIGN KEY ("User_ID") REFERENCES dbo."UserAccount"("User_ID")`

### `dbo."ClientQuotation"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `CQ_ID` | integer | no | auto-generated |
| `CQissue_date` | date | no |  |
| `CQvalid_until_date` | date | no |  |
| `CQproposed_total_amount` | numeric(18, 2) | no |  |
| `QCsummary` | text | yes |  |
| `QCdecision_status` | varchar(50) | no |  |
| `Admin_id` | integer | no |  |
| `Work_request_id` | integer | no |  |

- `PK_ClientQuotation`: `PRIMARY KEY ("CQ_ID")`
- `FK_ClientQuotation_Administrator`: `FOREIGN KEY ("Admin_id") REFERENCES dbo."Administrator"("User_ID")`
- `FK_ClientQuotation_WorkRequest`: `FOREIGN KEY ("Work_request_id") REFERENCES dbo."WorkRequest"("WR_ID")`
- `CK_ClientQuotation_Amount`: `CHECK (("CQproposed_total_amount" >= 0))`
- `CK_ClientQuotation_Validity`: `CHECK (("CQvalid_until_date" >= "CQissue_date"))`

### `dbo."CompanyMaterialRequest"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `CMR_ID` | integer | no | auto-generated |
| `CMRclosing_date` | date | yes |  |
| `CMRissue_date` | date | no |  |
| `CMR_status` | varchar(50) | no |  |
| `Admin_id` | integer | no |  |
| `Warehouse_id` | integer | no |  |

- `PK_CompanyMaterialRequest`: `PRIMARY KEY ("CMR_ID")`
- `FK_CMR_Administrator`: `FOREIGN KEY ("Admin_id") REFERENCES dbo."Administrator"("User_ID")`
- `FK_CMR_Warehouse`: `FOREIGN KEY ("Warehouse_id") REFERENCES dbo."Warehouse"("WAR_ID")`
- `CK_CMR_Dates`: `CHECK ((("CMRclosing_date" IS NULL) OR ("CMRclosing_date" >= "CMRissue_date")))`

### `dbo."CompanyRequestContainsMaterial"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `Company_material_request_id` | integer | no |  |
| `Material_code` | varchar(50) | no |  |
| `Target_unit_price` | numeric(18, 2) | no |  |

- `PK_CompanyRequestContainsMaterial`: `PRIMARY KEY ("Company_material_request_id", "Material_code")`
- `FK_CRCM_CMR`: `FOREIGN KEY ("Company_material_request_id") REFERENCES dbo."CompanyMaterialRequest"("CMR_ID")`
- `FK_CRCM_Material`: `FOREIGN KEY ("Material_code") REFERENCES dbo."Material"("MAT_code")`
- `CK_CRCM_TargetPrice`: `CHECK (("Target_unit_price" >= 0))`

### `dbo."Complaint"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `COM_ID` | integer | no | auto-generated |
| `COMbody` | text | no |  |
| `COMsubject` | varchar(255) | no |  |
| `COMsent_date` | timestamp(0) | no |  |
| `COMstatus` | varchar(50) | no |  |
| `Comp_User_ID` | integer | no |  |

- `PK_Complaint`: `PRIMARY KEY ("COM_ID")`
- `FK_Complaint_UserAccount`: `FOREIGN KEY ("Comp_User_ID") REFERENCES dbo."UserAccount"("User_ID")`

### `dbo."Engineer"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `User_ID` | integer | no |  |
| `ENGspecialization` | varchar(150) | no |  |
| `ENGyear_of_exp` | integer | no |  |
| `ENGsalary` | numeric(18, 2) | no |  |

- `PK_Engineer`: `PRIMARY KEY ("User_ID")`
- `FK_Engineer_UserAccount`: `FOREIGN KEY ("User_ID") REFERENCES dbo."UserAccount"("User_ID")`
- `CK_Engineer_Experience`: `CHECK (("ENGyear_of_exp" >= 0))`
- `CK_Engineer_Salary`: `CHECK (("ENGsalary" >= 0))`

### `dbo."Material"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `MAT_code` | varchar(50) | no |  |
| `MATname` | varchar(200) | no |  |
| `MATunit_of_measure` | varchar(50) | no |  |

- `PK_Material`: `PRIMARY KEY ("MAT_code")`

### `dbo."MaterialTransfer"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `MT_ID` | integer | no | auto-generated |
| `MTdate` | timestamp(0) | no |  |
| `MTstatus` | varchar(50) | no |  |
| `MTtype` | varchar(50) | no |  |
| `Admin_id` | integer | no |  |

- `PK_MaterialTransfer`: `PRIMARY KEY ("MT_ID")`
- `FK_MaterialTransfer_Administrator`: `FOREIGN KEY ("Admin_id") REFERENCES dbo."Administrator"("User_ID")`

### `dbo."Message"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `M_ID` | integer | no | auto-generated |
| `Mbody` | text | no |  |
| `Msubject` | varchar(255) | no |  |
| `Msent_time` | timestamp(0) | no |  |
| `Sender_ID` | integer | no |  |
| `Recipient_ID` | integer | no |  |

- `PK_Message`: `PRIMARY KEY ("M_ID")`
- `FK_Message_Recipient`: `FOREIGN KEY ("Recipient_ID") REFERENCES dbo."UserAccount"("User_ID")`
- `FK_Message_Sender`: `FOREIGN KEY ("Sender_ID") REFERENCES dbo."UserAccount"("User_ID")`

### `dbo."OfferContainsMaterial"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `Supplier_offer_id` | integer | no |  |
| `Material_code` | varchar(50) | no |  |
| `Qty` | numeric(18, 3) | no |  |
| `Unit_Price` | numeric(18, 2) | no |  |

- `PK_OfferContainsMaterial`: `PRIMARY KEY ("Supplier_offer_id", "Material_code")`
- `FK_OCM_Material`: `FOREIGN KEY ("Material_code") REFERENCES dbo."Material"("MAT_code")`
- `FK_OCM_SupplierOffer`: `FOREIGN KEY ("Supplier_offer_id") REFERENCES dbo."SupplierOffer"("SO_ID")`
- `CK_OCM_Qty`: `CHECK (("Qty" > 0))`
- `CK_OCM_UnitPrice`: `CHECK (("Unit_Price" >= 0))`

### `dbo."Payment"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `PAY_ref` | varchar(100) | no |  |
| `PAYamount` | numeric(18, 2) | no |  |
| `PAYdate` | timestamp(0) | no |  |
| `PAYstatus` | varchar(50) | no |  |
| `PAYvalidation_link` | varchar(2048) | yes |  |
| `Supplier_offer_id` | integer | yes |  |
| `Admin_id` | integer | yes |  |
| `Verification_date` | timestamp(0) | yes |  |

- `PK_Payment`: `PRIMARY KEY ("PAY_ref")`
- `FK_Payment_Administrator`: `FOREIGN KEY ("Admin_id") REFERENCES dbo."Administrator"("User_ID")`
- `FK_Payment_SupplierOffer`: `FOREIGN KEY ("Supplier_offer_id") REFERENCES dbo."SupplierOffer"("SO_ID")`
- `CK_Payment_Amount`: `CHECK (("PAYamount" >= 0))`

### `dbo."PaymentProject"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `PAY_ref` | varchar(100) | no |  |
| `Project_ID` | integer | no |  |

- `PK_PaymentProject`: `PRIMARY KEY ("PAY_ref")`
- `FK_PaymentProject_Payment`: `FOREIGN KEY ("PAY_ref") REFERENCES dbo."Payment"("PAY_ref")`
- `FK_PaymentProject_Project`: `FOREIGN KEY ("Project_ID") REFERENCES dbo."Project"("P_ID")`

### `dbo."Project"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `P_ID` | integer | no | auto-generated |
| `Pname` | varchar(200) | no |  |
| `Plocation` | varchar(500) | no |  |
| `Papproved_budget` | numeric(18, 2) | no |  |
| `Pstatus` | varchar(50) | no |  |
| `Pcompletion_percent` | numeric(5, 2) | no | 0 |
| `Pactual_end_date` | date | yes |  |
| `Ptarget_date` | date | no |  |
| `Pstart_date` | date | no |  |
| `Leader_eng_id` | integer | no |  |
| `Assignment_date` | date | no |  |
| `Client_quotation_id` | integer | no |  |

- `PK_Project`: `PRIMARY KEY ("P_ID")`
- `FK_Project_ClientQuotation`: `FOREIGN KEY ("Client_quotation_id") REFERENCES dbo."ClientQuotation"("CQ_ID")`
- `FK_Project_Engineer`: `FOREIGN KEY ("Leader_eng_id") REFERENCES dbo."Engineer"("User_ID")`
- `CK_Project_Budget`: `CHECK (("Papproved_budget" >= 0))`
- `CK_Project_Completion`: `CHECK ((("Pcompletion_percent" >= 0) AND ("Pcompletion_percent" <= 100)))`
- `CK_Project_Dates`: `CHECK ((("Ptarget_date" >= "Pstart_date") AND (("Pactual_end_date" IS NULL) OR ("Pactual_end_date" >= "Pstart_date"))))`

### `dbo."ProjectMaterialRequest"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `PMR_ID` | integer | no | auto-generated |
| `PMRstatus` | varchar(50) | no |  |
| `PMRpriority` | varchar(30) | no |  |
| `PMRdate` | date | no |  |
| `PMRnotes` | text | yes |  |
| `PMRneeded_by_date` | date | no |  |
| `Project_ID` | integer | no |  |

- `PK_ProjectMaterialRequest`: `PRIMARY KEY ("PMR_ID")`
- `FK_PMR_Project`: `FOREIGN KEY ("Project_ID") REFERENCES dbo."Project"("P_ID")`
- `CK_PMR_Dates`: `CHECK (("PMRneeded_by_date" >= "PMRdate"))`

### `dbo."ProjectMaterialRequestsMaterial"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `Project_material_request_id` | integer | no |  |
| `Material_code` | varchar(50) | no |  |
| `Quantity` | numeric(18, 3) | no |  |

- `PK_ProjectMaterialRequestsMaterial`: `PRIMARY KEY ("Project_material_request_id", "Material_code")`
- `FK_PMRM_Material`: `FOREIGN KEY ("Material_code") REFERENCES dbo."Material"("MAT_code")`
- `FK_PMRM_ProjectMaterialRequest`: `FOREIGN KEY ("Project_material_request_id") REFERENCES dbo."ProjectMaterialRequest"("PMR_ID")`
- `CK_PMRM_Quantity`: `CHECK (("Quantity" > 0))`

### `dbo."ProjectStock"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `Project_ID` | integer | no |  |
| `Material_code` | varchar(50) | no |  |
| `Allocated_Quantity` | numeric(18, 3) | no |  |
| `Consumed_Quantity` | numeric(18, 3) | no |  |

- `PK_ProjectStock`: `PRIMARY KEY ("Project_ID", "Material_code")`
- `FK_PS_Material`: `FOREIGN KEY ("Material_code") REFERENCES dbo."Material"("MAT_code")`
- `FK_PS_Project`: `FOREIGN KEY ("Project_ID") REFERENCES dbo."Project"("P_ID")`
- `CK_PS_AllocatedQuantity`: `CHECK (("Allocated_Quantity" >= 0))`
- `CK_PS_ConsumedQuantity`: `CHECK (("Consumed_Quantity" >= 0))`

### `dbo."ProjectTask"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `PT_ID` | integer | no | auto-generated |
| `PTname` | varchar(200) | no |  |
| `PTdescription` | text | yes |  |
| `PTstart_date` | date | no |  |
| `PTdeadline_date` | date | no |  |
| `PTtask_status` | varchar(50) | no |  |
| `Supervisor_eng_id` | integer | no |  |
| `Project_ID` | integer | no |  |

- `PK_ProjectTask`: `PRIMARY KEY ("PT_ID")`
- `FK_ProjectTask_Engineer`: `FOREIGN KEY ("Supervisor_eng_id") REFERENCES dbo."Engineer"("User_ID")`
- `FK_ProjectTask_Project`: `FOREIGN KEY ("Project_ID") REFERENCES dbo."Project"("P_ID")`
- `CK_ProjectTask_Dates`: `CHECK (("PTdeadline_date" >= "PTstart_date"))`

### `dbo."SiteInspection"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `SI_ID` | integer | no | auto-generated |
| `SIdate` | timestamp(0) | no |  |
| `SIdescription` | text | no |  |
| `SInotes` | text | yes |  |
| `SIestimated_cost` | numeric(18, 2) | yes |  |
| `SIstatus` | varchar(50) | no |  |
| `Cond_Engineer_ID` | integer | yes |  |
| `Assignment_date` | date | yes |  |
| `P_ID` | integer | yes |  |

- `PK_SiteInspection`: `PRIMARY KEY ("SI_ID")`
- `FK_SiteInspection_Engineer`: `FOREIGN KEY ("Cond_Engineer_ID") REFERENCES dbo."Engineer"("User_ID")`
- `FK_SiteInspection_Project`: `FOREIGN KEY ("P_ID") REFERENCES dbo."Project"("P_ID")`
- `CK_SiteInspection_Cost`: `CHECK (("SIestimated_cost" >= 0))`

### `dbo."Supplier"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `User_ID` | integer | no |  |
| `Stax_reg_no` | varchar(50) | no |  |
| `Saddress` | varchar(500) | no |  |

- `PK_Supplier`: `PRIMARY KEY ("User_ID")`
- `FK_Supplier_UserAccount`: `FOREIGN KEY ("User_ID") REFERENCES dbo."UserAccount"("User_ID")`

### `dbo."SupplierOffer"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `SO_ID` | integer | no | auto-generated |
| `SOsubmission_date` | timestamp(0) | no |  |
| `SOstatus` | varchar(50) | no |  |
| `SOvalidity_days` | integer | no |  |
| `Supplier_id` | integer | no |  |
| `Company_material_request_id` | integer | no |  |

- `PK_SupplierOffer`: `PRIMARY KEY ("SO_ID")`
- `FK_SupplierOffer_CMR`: `FOREIGN KEY ("Company_material_request_id") REFERENCES dbo."CompanyMaterialRequest"("CMR_ID")`
- `FK_SupplierOffer_Supplier`: `FOREIGN KEY ("Supplier_id") REFERENCES dbo."Supplier"("User_ID")`
- `CK_SupplierOffer_Validity`: `CHECK (("SOvalidity_days" >= 0))`

### `dbo."TransferredMaterials"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `Material_transfer_ID` | integer | no |  |
| `Material_code` | varchar(50) | no |  |
| `Quantity` | numeric(18, 3) | no |  |

- `PK_TransferredMaterials`: `PRIMARY KEY ("Material_transfer_ID", "Material_code")`
- `FK_TM_Material`: `FOREIGN KEY ("Material_code") REFERENCES dbo."Material"("MAT_code")`
- `FK_TM_MaterialTransfer`: `FOREIGN KEY ("Material_transfer_ID") REFERENCES dbo."MaterialTransfer"("MT_ID")`
- `CK_TM_Quantity`: `CHECK (("Quantity" > 0))`

### `dbo."TransferringDetails"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `Material_transfer_ID` | integer | no |  |
| `Source_project` | integer | yes |  |
| `Destination_project` | integer | yes |  |
| `Involved_warehouse_id` | integer | yes |  |

- `PK_TransferringDetails`: `PRIMARY KEY ("Material_transfer_ID")`
- `FK_TD_DestinationProject`: `FOREIGN KEY ("Destination_project") REFERENCES dbo."Project"("P_ID")`
- `FK_TD_MaterialTransfer`: `FOREIGN KEY ("Material_transfer_ID") REFERENCES dbo."MaterialTransfer"("MT_ID")`
- `FK_TD_SourceProject`: `FOREIGN KEY ("Source_project") REFERENCES dbo."Project"("P_ID")`
- `FK_TD_Warehouse`: `FOREIGN KEY ("Involved_warehouse_id") REFERENCES dbo."Warehouse"("WAR_ID")`

### `dbo."UserAccount"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `User_ID` | integer | no | auto-generated |
| `Uname` | varchar(150) | no |  |
| `Uphone_number` | varchar(20) | yes |  |
| `Upassword` | varchar(255) | no |  |
| `Uemail` | varchar(254) | no |  |
| `Ucreation_date` | timestamp(0) | no | (clock_timestamp())::timestamp(0) |
| `Uacc_status` | varchar(30) | no | 'Pending' |

- `PK_UserAccount`: `PRIMARY KEY ("User_ID")`
- `UQ_UserAccount_Email`: `UNIQUE ("Uemail")`

### `dbo."Warehouse"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `WAR_ID` | integer | no | auto-generated |
| `WARname` | varchar(150) | no |  |
| `WARaddress` | varchar(500) | no |  |
| `WARcapacity` | numeric(18, 3) | no |  |
| `WARphone` | varchar(20) | yes |  |

- `PK_Warehouse`: `PRIMARY KEY ("WAR_ID")`
- `CK_Warehouse_Capacity`: `CHECK (("WARcapacity" >= 0))`

### `dbo."WarehouseMaterial"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `Warehouse_id` | integer | no |  |
| `Material_code` | varchar(50) | no |  |
| `Available_Quantity` | numeric(18, 3) | no |  |

- `PK_WarehouseMaterial`: `PRIMARY KEY ("Warehouse_id", "Material_code")`
- `FK_WM_Material`: `FOREIGN KEY ("Material_code") REFERENCES dbo."Material"("MAT_code")`
- `FK_WM_Warehouse`: `FOREIGN KEY ("Warehouse_id") REFERENCES dbo."Warehouse"("WAR_ID")`
- `CK_WM_Quantity`: `CHECK (("Available_Quantity" >= 0))`

### `dbo."WorkRequest"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `WR_ID` | integer | no | auto-generated |
| `WRtitle` | varchar(200) | no |  |
| `WRdescription` | text | no |  |
| `WRsite_address` | varchar(500) | no |  |
| `WRsubmission_date` | timestamp(0) | no |  |
| `WRstatus` | varchar(50) | no |  |
| `Client_id` | integer | no |  |

- `PK_WorkRequest`: `PRIMARY KEY ("WR_ID")`
- `FK_WorkRequest_Client`: `FOREIGN KEY ("Client_id") REFERENCES dbo."Client"("User_ID")`

### `dbo."WorkRequestSiteInspection"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `SI_ID` | integer | no |  |
| `WR_ID` | integer | no |  |

- `PK_WorkRequestSiteInspection`: `PRIMARY KEY ("SI_ID", "WR_ID")`
- `FK_WRSI_SiteInspection`: `FOREIGN KEY ("SI_ID") REFERENCES dbo."SiteInspection"("SI_ID")`
- `FK_WRSI_WorkRequest`: `FOREIGN KEY ("WR_ID") REFERENCES dbo."WorkRequest"("WR_ID")`

### `dbo."Worker"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `User_ID` | integer | no |  |
| `Wsalary` | numeric(18, 2) | no |  |
| `Wskills` | text | yes |  |
| `Wavailability` | boolean | no | true |
| `Task_ID` | integer | yes |  |
| `Assignment_date` | date | yes |  |

- `PK_Worker`: `PRIMARY KEY ("User_ID")`
- `FK_Worker_ProjectTask`: `FOREIGN KEY ("Task_ID") REFERENCES dbo."ProjectTask"("PT_ID")`
- `FK_Worker_UserAccount`: `FOREIGN KEY ("User_ID") REFERENCES dbo."UserAccount"("User_ID")`
- `CK_Worker_Salary`: `CHECK (("Wsalary" >= 0))`

### `auth."Session"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `Session_ID` | varchar(64) | no |  |
| `User_ID` | integer | no |  |
| `Created_at` | timestamp with time zone | no | now() |
| `Expires_at` | timestamp with time zone | no |  |
| `Credential_fp` | varchar(64) | no |  |

- `PK_Session`: `PRIMARY KEY ("Session_ID")`
- `FK_Session_UserAccount`: `FOREIGN KEY ("User_ID") REFERENCES dbo."UserAccount"("User_ID")`

### `portal."supplier_catalog"`

| Column | Type | NULL | Default |
| --- | --- | --- | --- |
| `supplier_id` | integer | no |  |
| `material_code` | varchar(50) | no |  |
| `unit_price` | numeric(18, 2) | no |  |
| `delivery_days` | bigint | no |  |

- `supplier_catalog_pkey`: `PRIMARY KEY (supplier_id, material_code)`
- `supplier_catalog_material_code_fkey`: `FOREIGN KEY (material_code) REFERENCES dbo."Material"("MAT_code")`
- `supplier_catalog_supplier_id_fkey`: `FOREIGN KEY (supplier_id) REFERENCES dbo."Supplier"("User_ID") ON DELETE CASCADE`
- `supplier_catalog_delivery_days_check`: `CHECK ((delivery_days >= 0))`
- `supplier_catalog_unit_price_check`: `CHECK ((unit_price >= 0))`
