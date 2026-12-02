# Implementation Plan: CSV export

## Overview

**Execution:** single-pr — 2 files

Add a CSV export button to the orders page.

## Open Questions

None.

## Tasks

### Task 1: Add CSV export button to the orders page

**Files:** apps/web/components/OrdersToolbar.tsx, apps/web/lib/export.ts
**Dependencies:** none

**Acceptance criteria:**
- The orders toolbar shows an "Export CSV" button.
- Clicking it downloads the visible orders as a CSV file.

**Verification:** `npm test -w @acme/web -- OrdersToolbar`
