# BURTCO Garage and Plant Management Software — production readiness

## Fixed product rules

- CheckPlant and CheckTruck are separate operational products. They share only the BURTCO commercial control plane.
- CheckPlant owns plant assets, hours-based checks, lubrication, plant defects, servicing and plant engineering jobs.
- CheckTruck owns powered fleet assets and trailers, driver checks, kilometres for powered vehicles, independent trailer records, safety inspections and garage jobs.
- A tractor and trailer selected in one driver session create two separate check records and two separate defect histories.
- Every asset supports multiple periodic maintenance schedules. Customer managers may edit intervals, warning thresholds and due dates, with an audit trail.
- Regulatory baseline questions cannot be removed by tenant users. Tenant-specific questions may be added.
- Out-of-service assets suppress routine reminders but remain visible; return to service requires authorised review.

## Production work requiring live infrastructure

1. Create a dedicated Supabase commercial project and environments for development, staging and production.
2. Implement tenant, product and site-scoped row-level security. UI filtering is not security.
3. Add authenticated roles: BURTCO super-admin, tenant owner, manager, engineer, driver/operator, stores and read-only.
4. Migrate the proven CheckPlant operational logic without altering the current live KCM deployment.
5. Build CheckTruck as a separate application using the same job/parts/service patterns.
6. Integrate Stripe only after tenant provisioning, entitlement checks and webhook idempotency are tested.
7. Add immutable audit events, document retention, backups, recovery testing and monitoring.
8. Complete UK GDPR documentation, processor agreements, privacy notice, terms and retention policy.
9. Have vehicle check templates independently reviewed against current official guidance before release; do not claim DVSA approval.
10. Run tenant-isolation, permission, accessibility, mobile, offline/retry and regression tests before pilot use.

## Acceptance criteria

- A user from tenant A cannot access tenant B by URL, API, export, search or attachment reference.
- CheckPlant-only users never see CheckTruck operational screens, and vice versa.
- Dual-product users make an explicit product choice; switching cannot mix records.
- Meter readings cannot decrease without an authorised correction and audit reason.
- Safety-critical vehicle defects place only the affected vehicle or trailer out of service.
- Completing an authorised job resolves linked defects and updates the correct asset history.
- Maintenance due status is calculated independently for each schedule and asset.
- Lubrication schedules are accessible within CheckPlant and exclude CheckTruck assets.
- Manager counters link to the exact filtered records counted.
- Exports and PDFs contain tenant, product, asset, author, timestamps and version identifiers.

## Prototype status

The HTML prototypes are interaction specifications. They use browser memory or in-memory fictional data and are not suitable for real customers, regulatory records, billing or personal data.
