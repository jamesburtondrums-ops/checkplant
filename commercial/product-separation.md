# BURTCO product separation

CheckPlant and CheckTruck are independent operational products under BURTCO Garage and Plant Management Software. Do not merge operational screens, checks, asset registers, defects, jobs, service histories or reports. Preserve existing CheckPlant behaviour. CheckTruck reuses proven engineering workflow patterns, not mixed operational records.

## Access
Tenant entitlements may enable either or both products. Users assigned one product enter it directly; dual-product users choose or switch explicitly. Production authorization must enforce tenant AND product scope on the server. UI routing is not authorization.

## CheckPlant
Plant assets, operator checks, hours, plant service schedules, lubrication, plant defects, engineering jobs and reports.

## CheckTruck
Fleet and independent trailers, driver checks, vehicle-specific verified regulatory templates, kilometre readings for powered vehicles, calendar-based trailer schedules and optional valid mileage, periodic maintenance, garage jobs and fleet reports. Tractor and trailer inspection records remain independent even when captured during one driver session.

## Commercial control plane
Shared BURTCO Control Centre for CRM, subscriptions, tenant provisioning and support. Operational data is product-scoped. Any cross-product inventory or consolidated reporting is a separate decision requiring explicit approval. Existing live CheckPlant remains unchanged.

## Migration
The earlier unified workshop prototype is a reference only, not the target architecture. No production deployment or database migration until authorization, product isolation and regression tests pass.
