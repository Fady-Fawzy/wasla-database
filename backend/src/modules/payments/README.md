# Module: `payments`

- **Assigned Endpoints:** SUP-004, ADM-014, ADM-015
- **Owned Database Tables:** dbo.Payment, dbo.PaymentProject
- **Rules:** A supplier payment is recorded by an administrator and verified by the supplier. A client payment is recorded by the client, then verified or rejected by an administrator, who becomes `Admin_id`. The key of `PaymentProject` is `PAY_ref`.
