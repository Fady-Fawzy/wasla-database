-- Targeted B-tree, partial, and functional indexes for foreign keys, filters, and sorts in dbo.
-- Safe and idempotent (IF NOT EXISTS).

CREATE INDEX IF NOT EXISTS "IX_UserAccount_Email_Lower" ON "dbo"."UserAccount" (lower("Uemail"));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_UserAccount_Status" ON "dbo"."UserAccount" ("Uacc_status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_Project_Leader_eng_id" ON "dbo"."Project" ("Leader_eng_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_Project_Client_quotation_id" ON "dbo"."Project" ("Client_quotation_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_Project_Status" ON "dbo"."Project" ("Pstatus");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_WorkRequest_Client_id" ON "dbo"."WorkRequest" ("Client_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_WorkRequest_Status" ON "dbo"."WorkRequest" ("WRstatus");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_ClientQuotation_Work_request_id" ON "dbo"."ClientQuotation" ("Work_request_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_ClientQuotation_Status" ON "dbo"."ClientQuotation" ("QCdecision_status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_SiteInspection_P_ID" ON "dbo"."SiteInspection" ("P_ID") WHERE "P_ID" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_SiteInspection_Cond_Engineer_ID" ON "dbo"."SiteInspection" ("Cond_Engineer_ID") WHERE "Cond_Engineer_ID" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_SiteInspection_Status" ON "dbo"."SiteInspection" ("SIstatus");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_ProjectTask_Project_ID" ON "dbo"."ProjectTask" ("Project_ID");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_ProjectTask_Supervisor_eng_id" ON "dbo"."ProjectTask" ("Supervisor_eng_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_ProjectTask_Status" ON "dbo"."ProjectTask" ("PTtask_status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_Worker_Task_ID" ON "dbo"."Worker" ("Task_ID") WHERE "Task_ID" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_Message_Sender_Sent" ON "dbo"."Message" ("Sender_ID", "Msent_time" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_Message_Recipient_Sent" ON "dbo"."Message" ("Recipient_ID", "Msent_time" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_Complaint_User_ID" ON "dbo"."Complaint" ("Comp_User_ID");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_Complaint_Status" ON "dbo"."Complaint" ("COMstatus");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_Payment_Supplier_offer_id" ON "dbo"."Payment" ("Supplier_offer_id") WHERE "Supplier_offer_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_Payment_Status" ON "dbo"."Payment" ("PAYstatus");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_PaymentProject_Project_ID" ON "dbo"."PaymentProject" ("Project_ID");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_SupplierOffer_CMR_id" ON "dbo"."SupplierOffer" ("Company_material_request_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_SupplierOffer_Supplier_id" ON "dbo"."SupplierOffer" ("Supplier_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_SupplierOffer_Status" ON "dbo"."SupplierOffer" ("SOstatus");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_CMR_Status" ON "dbo"."CompanyMaterialRequest" ("CMR_status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_PMR_Project_ID" ON "dbo"."ProjectMaterialRequest" ("Project_ID");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_PMR_Status" ON "dbo"."ProjectMaterialRequest" ("PMRstatus");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_MaterialTransfer_Status_Date" ON "dbo"."MaterialTransfer" ("MTstatus", "MTdate" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_TransferringDetails_Source_project" ON "dbo"."TransferringDetails" ("Source_project") WHERE "Source_project" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_TransferringDetails_Destination_project" ON "dbo"."TransferringDetails" ("Destination_project") WHERE "Destination_project" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_TransferringDetails_Warehouse" ON "dbo"."TransferringDetails" ("Involved_warehouse_id") WHERE "Involved_warehouse_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_WarehouseMaterial_Material_code" ON "dbo"."WarehouseMaterial" ("Material_code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_ProjectStock_Material_code" ON "dbo"."ProjectStock" ("Material_code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_TransferredMaterials_Material_code" ON "dbo"."TransferredMaterials" ("Material_code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "IX_OfferContainsMaterial_Material_code" ON "dbo"."OfferContainsMaterial" ("Material_code");
