# Implementation Plan: lint rules

## Overview

**Execution:** single-pr — 2 files

## Open Questions

None.

## Phase 1: shared options

### Task 1: Shared restricted-imports options

**Files:** packages/eslint-config-common/options.js
**Dependencies:** none

**Acceptance criteria:**
- `options.js` exports the restricted-import paths list.

**Verification:** `node -e "require('./packages/eslint-config-common/options.js')"`

## Phase 2: add the rules

### Task 2: Add no-restricted-imports rule

**Files:** packages/eslint-config-common/index.js
**Dependencies:** Task 1

**Acceptance criteria:**
- `index.js` enables `no-restricted-imports` using the shared options.

**Verification:** `node -e "require('./packages/eslint-config-common/index.js')"`

### Task 3: Add no-restricted-syntax rule

**Files:** packages/eslint-config-common/index.js
**Dependencies:** Task 1

**Acceptance criteria:**
- `index.js` enables `no-restricted-syntax` for default exports.

**Verification:** `node -e "require('./packages/eslint-config-common/index.js')"`
