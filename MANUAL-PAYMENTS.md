Manual payment rollout

Run the migration once per existing database. Skip it when the verification checks already pass.

Apply scripts/migrate-manual-payments.sql before deploying. This transaction includes preflight guards and rolls back on errors. The SQL in singularity.sql remains the bootstrap schema for fresh databases. Check existing non-failed registrations per track first: resolve any totals above 20 and duplicate active payments before enabling checkout. Existing PayU payments retain their verifier; new checkouts use manual UPI.

QR mapping (attachment order):
AI Hardware Track (stored as "Cyberwave AI Hardware Track"): devyani-upi.png (Devyani Pramod Palaye), generated from the supplied devyani.jpeg with am=1000.00 and cu=INR. Admins must still verify the received amount.
Health & Emergency Services: rushabh-upi.png
FinTech: subham-upi.png
Environmental: krishna-upi.png

Admin: sign in using ADMIN_EMAIL and visit /manage#review under E-Cell. Compare each submitted 12-digit reference and amount against the receiving account before confirming. Rejection releases the spot. Confirmed and review payments hold capacity permanently; unpaid manual reservations expire after 15 minutes. Late payments require organiser reconciliation; never instruct the team to pay twice. QR images can be saved and scanned after expiry, so manual reconciliation remains necessary.

Availability includes reservations and pending reviews. Confirmed registration count increases only on approval. Track selection alone does not reserve capacity. The backend serializes checkout per track. Admins can view all-time team results at /admin#singularity. Team payments are separate from regular ticket revenue.
