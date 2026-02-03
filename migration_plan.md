# Zotero 8 Migration Plan

## Executive Summary

This document outlines the migration strategy for the EndNote Date Fixer plugin from Zotero 7 to Zotero 8.

**Migration Complexity: LOW**

The plugin is in excellent shape for Zotero 8 migration because:
- Uses native `async/await` (no Bluebird dependencies)
- No JSM modules to convert
- No deprecated Firefox APIs
- Simple, minimal architecture

**Key Changes Required:**
1. Update `manifest.json` version constraints
2. Move hardcoded user-facing strings to Fluent localization
3. Set up dual-version build/release workflow

---

## Pre-Migration Checklist

- [ ] Create `v8` branch (COMPLETED)
- [ ] Review Zotero 8 developer documentation
- [ ] Install Zotero 8 beta for testing
- [ ] Backup current `main` branch state
- [ ] Review current plugin functionality
- [ ] Document known issues

---

## Required Changes

### 1. Update manifest.json Version Constraints

**File:** `C:\dev\endnote-date-fixer\manifest.json`

**Current (lines 11-12):**
```json
"strict_min_version": "7.0",
"strict_max_version": "7.1.*"
```

**Change to:**
```json
"strict_min_version": "7.0",
"strict_max_version": "8.*"
```

**Rationale:** Zotero 8 is not compatible with `7.1.*` max version constraint. Setting to `8.*` allows the plugin to install on Zotero 8 while maintaining backward compatibility with Zotero 7.0+.

**Impact:** CRITICAL - Plugin will not install on Zotero 8 without this change.

---

## Recommended Changes

### 2. Localize Hardcoded User-Facing Strings

**File:** `C:\dev\endnote-date-fixer\date-fixer.js`

**Current (lines 117-118):**
```javascript
const reportMessage = `Processing complete. Updated dates for ${updatedCount} items and cleaned up the associated notes.`;
window.alert(reportMessage, "EndNote Date Fixer");
```

**Step 2a: Add to locale/en-US/date-fixer.ftl**
```fluent
date-fixer-menu-item =
.label = Fix EndNote Import Dates

date-fixer-success-message = Processing complete. Updated dates for { $count } items and cleaned up the associated notes.
date-fixer-title = EndNote Date Fixer
```

**Step 2b: Update date-fixer.js (lines 117-118)**
```javascript
// Get localized strings
const [reportMessage, title] = await window.document.l10n.formatValues([
  { id: 'date-fixer-success-message', args: { count: updatedCount } },
  { id: 'date-fixer-title' }
]);
window.alert(reportMessage, title);
```

**Rationale:** User-facing strings should be localized for proper internationalization support.

---

## Optional Changes (Future-Proofing)

### 3. Consider ESM Module Migration

**Current:** Uses `Services.scriptloader.loadSubScript()` in bootstrap.js

**Optional Future Approach:**
1. Rename `date-fixer.js` to `date-fixer.mjs`
2. Add `export` to DateFixer object
3. Use `ChromeUtils.importESModule()` instead of `loadSubScript()`

**Recommendation:** DEFER - `loadSubScript()` still works in Zotero 8. Migrate only if required for future Zotero versions.

---

## GitHub Actions Dual-Version Workflow

### Overview

The new workflow strategy supports building and releasing both Zotero 7 and Zotero 8 versions separately using branch-specific workflows.

### Architecture

```
┌─────────────────┐         ┌─────────────────┐
│   main branch   │         │   v8 branch     │
│  (Zotero 7.x)   │         │  (Zotero 8.x)   │
└────────┬────────┘         └────────┬────────┘
         │                           │
         │ Tag: v7-1.0.0             │ Tag: v8-1.0.0
         ▼                           ▼
┌─────────────────┐         ┌─────────────────┐
│ release-v7.yml  │         │ release-v8.yml  │
└────────┬────────┘         └────────┬────────┘
         │                           │
         ▼                           ▼
endnote-date-fixer-       endnote-date-fixer-
v7-1.0.0.xpi              v8-1.0.0.xpi
```

### New Workflow Files

#### 1. Create .github/workflows/release-v7.yml (on main branch)

```yaml
name: Release Zotero 7

on:
  push:
    tags:
      - 'v7-*'  # Trigger on tags like v7-1.0.0, v7-1.1.0, etc.

jobs:
  build-and-release:
    permissions:
      contents: write
    runs-on: ubuntu-latest

    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Validate manifest version
        run: |
          MAX_VERSION=$(jq -r '.applications.zotero.strict_max_version' manifest.json)
          if [[ ! "$MAX_VERSION" =~ ^7\. ]]; then
            echo "ERROR: manifest.json strict_max_version is '$MAX_VERSION', expected '7.x' for Zotero 7 build"
            exit 1
          fi
          echo "✓ Manifest validated for Zotero 7 ($MAX_VERSION)"

      - name: Extract version from tag
        id: version
        run: echo "VERSION=${GITHUB_REF#refs/tags/v7-}" >> $GITHUB_OUTPUT

      - name: Build XPI
        run: |
          XPI_NAME="endnote-date-fixer-v7-${{ steps.version.outputs.VERSION }}.xpi"
          zip -r $XPI_NAME bootstrap.js date-fixer.js manifest.json locale/
          echo "XPI_FILE=$XPI_NAME" >> $GITHUB_ENV

      - name: Upload artifact
        uses: actions/upload-artifact@v4
        with:
          name: xpi-v7
          path: ${{ env.XPI_FILE }}
          retention-days: 90

      - name: Create Release
        uses: softprops/action-gh-release@v2
        with:
          name: Zotero 7 v${{ steps.version.outputs.VERSION }}
          body: |
            ## Zotero 7 Release v${{ steps.version.outputs.VERSION }}

            ### Installation
            1. Download the `endnote-date-fixer-v7-${{ steps.version.outputs.VERSION }}.xpi` file below
            2. In Zotero 7, go to Tools → Add-ons
            3. Click the gear icon → Install Add-on From File
            4. Select the downloaded XPI file

            ### Requirements
            - Zotero 7.0 or later

            ### Zotero 8 Users
            If you're using Zotero 8, please install the [v8 release](https://github.com/utsmok/endnote-date-fixer/releases/tag/v8-${{ steps.version.outputs.VERSION }}) instead.

            ---
            See [CHANGELOG.md](https://github.com/utsmok/endnote-date-fixer/blob/main/CHANGELOG.md) for details.
          files: |
            ${{ env.XPI_FILE }}
```

#### 2. Create .github/workflows/release-v8.yml (on v8 branch)

```yaml
name: Release Zotero 8

on:
  push:
    tags:
      - 'v8-*'  # Trigger on tags like v8-1.0.0, v8-1.1.0, etc.

jobs:
  build-and-release:
    permissions:
      contents: write
    runs-on: ubuntu-latest

    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Validate manifest version
        run: |
          MAX_VERSION=$(jq -r '.applications.zotero.strict_max_version' manifest.json)
          if [[ ! "$MAX_VERSION" =~ ^8\. ]]; then
            echo "ERROR: manifest.json strict_max_version is '$MAX_VERSION', expected '8.x' for Zotero 8 build"
            exit 1
          fi
          echo "✓ Manifest validated for Zotero 8 ($MAX_VERSION)"

      - name: Extract version from tag
        id: version
        run: echo "VERSION=${GITHUB_REF#refs/tags/v8-}" >> $GITHUB_OUTPUT

      - name: Build XPI
        run: |
          XPI_NAME="endnote-date-fixer-v8-${{ steps.version.outputs.VERSION }}.xpi"
          zip -r $XPI_NAME bootstrap.js date-fixer.js manifest.json locale/
          echo "XPI_FILE=$XPI_NAME" >> $GITHUB_ENV

      - name: Upload artifact
        uses: actions/upload-artifact@v4
        with:
          name: xpi-v8
          path: ${{ env.XPI_FILE }}
          retention-days: 90

      - name: Create Release
        uses: softprops/action-gh-release@v2
        with:
          name: Zotero 8 v${{ steps.version.outputs.VERSION }}
          body: |
            ## Zotero 8 Release v${{ steps.version.outputs.VERSION }}

            ### Installation
            1. Download the `endnote-date-fixer-v8-${{ steps.version.outputs.VERSION }}.xpi` file below
            2. In Zotero 8, go to Tools → Add-ons
            3. Click the gear icon → Install Add-on From File
            4. Select the downloaded XPI file

            ### Requirements
            - Zotero 8.0 or later (also compatible with Zotero 7.0+)

            ### Zotero 7 Users
            If you're still using Zotero 7, you can use this release or install the [v7 release](https://github.com/utsmok/endnote-date-fixer/releases/tag/v7-${{ steps.version.outputs.VERSION }}) specifically for Zotero 7.

            ---
            See [CHANGELOG.md](https://github.com/utsmok/endnote-date-fixer/blob/v8/CHANGELOG.md) for details.
          files: |
            ${{ env.XPI_FILE }}
```

#### 3. Remove old workflow

**File:** `.github/workflows/main.yml`

**Action:** Delete or rename to `main.yml.backup`

### Version Tagging Convention

| Purpose | Git Tag | Branch | Output File |
|---------|---------|--------|-------------|
| Zotero 7 release | `v7-1.0.0` | main | `endnote-date-fixer-v7-1.0.0.xpi` |
| Zotero 8 release | `v8-1.0.0` | v8 | `endnote-date-fixer-v8-1.0.0.xpi` |

### Release Workflow Example

```bash
# To release Zotero 7 bugfix v1.0.1
git checkout main
# Make changes...
git commit -am "Fix date parsing edge case"
git tag v7-1.0.1
git push origin main
git push origin v7-1.0.1

# To release Zotero 8 initial version v1.0.0
git checkout v8
# Make changes (update manifest.json)...
git commit -am "Add Zotero 8 support"
git tag v8-1.0.0
git push origin v8
git push origin v8-1.0.0
```

---

## Step-by-Step Implementation

### Phase 1: Update Code on v8 Branch

**Branch:** `v8` (current branch)

1. **Update manifest.json**
   ```bash
   # Edit manifest.json line 12
   "strict_max_version": "8.*"
   ```

2. **Localize user-facing strings** (Recommended)
   ```bash
   # Edit locale/en-US/date-fixer.ftl
   # Add: date-fixer-success-message and date-fixer-title

   # Edit date-fixer.js lines 117-118
   # Replace hardcoded strings with l10n formatValues call
   ```

3. **Test changes locally**
   - Load plugin in Zotero 8 beta
   - Run the date fixer function
   - Verify all functionality works

4. **Commit changes**
   ```bash
   git add manifest.json date-fixer.js locale/en-US/date-fixer.ftl
   git commit -m "Add Zotero 8 support"
   ```

### Phase 2: Set Up GitHub Workflows

5. **Add release-v8.yml** (on v8 branch)
   ```bash
   # Create .github/workflows/release-v8.yml with content from above
   git add .github/workflows/release-v8.yml
   git commit -m "Add Zotero 8 release workflow"
   ```

6. **Switch to main and add release-v7.yml**
   ```bash
   git checkout main
   # Create .github/workflows/release-v7.yml with content from above
   git add .github/workflows/release-v7.yml
   git commit -m "Add Zotero 7 release workflow"
   ```

7. **Remove old workflow**
   ```bash
   git rm .github/workflows/main.yml
   git commit -m "Remove old unified workflow"
   ```

### Phase 3: Initial Releases

8. **Create initial v8 release**
   ```bash
   git checkout v8
   git push origin v8
   git tag v8-1.0.0
   git push origin v8-1.0.0
   ```

9. **Create v7 release** (if needed)
   ```bash
   git checkout main
   git push origin main
   git tag v7-1.0.1
   git push origin v7-1.0.1
   ```

---

## Testing Strategy

### Manual Testing Checklist

- [ ] **Install Test**
  - [ ] Plugin installs successfully on Zotero 8
  - [ ] Plugin appears in add-ons list
  - [ ] No console errors on startup

- [ ] **UI Test**
  - [ ] "Fix EndNote Import Dates" menu item appears in Tools menu
  - [ ] Menu item is correctly labeled
  - [ ] Fluent localization loads

- [ ] **Functional Test**
  - [ ] Create test item with EndNote import note
  - [ ] Run date fixer
  - [ ] Verify `dateAdded` is updated correctly
  - [ ] Verify `dateModified` is updated correctly
  - [ ] Verify note is deleted after processing
  - [ ] Verify success message displays

- [ ] **Edge Cases**
  - [ ] Library with no items
  - [ ] Items without notes
  - [ ] Notes without date patterns
  - [ ] Multiple notes per item

### Test Data

Create a test note with EndNote-style date markers:
```
This is an EndNote imported note.

Created: 2023-05-15T10:30:00
Modified: 2023-06-20T14:45:00
```

### Automated Testing (Optional)

Consider adding automated tests in the future:
- Unit tests for date parsing regex
- Integration tests with Zotero test framework

---

## Rollback Plan

### If Issues Occur After v8 Release

1. **Immediate Rollback**
   ```bash
   # Revert to v7 release
   git checkout main
   git tag -d v8-1.0.0  # Delete local tag
   git push origin :refs/tags/v8-1.0.0  # Delete remote tag
   ```

2. **Fix Issues on v8 Branch**
   ```bash
   git checkout v8
   # Make fixes...
   git commit -am "Fix critical issues"
   git tag v8-1.0.1
   git push origin v8 v8-1.0.1
   ```

3. **Revert to Previous Release**
   - Users can uninstall v8 plugin
   - Install v7 version from older release

### Rollback Triggers

- Plugin causes data corruption
- Plugin crashes Zotero
- Critical functionality broken
- User reports significant issues

---

## Risk Assessment

### Low Risk Items

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Minor UI issues | Low | Low | Beta testing |
| Localization issues | Low | Low | Community feedback |

### Medium Risk Items

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Date parsing regression | Low | Medium | Test with real data |
| Zotero API changes | Low | Medium | Review changelogs |

### Low Overall Risk

The migration risk is **LOW** because:
- Minimal code changes required
- No architectural changes
- Uses stable Zotero APIs
- Simple, well-tested functionality

---

## Code Files Summary

| File | Changes Required | Priority |
|------|------------------|----------|
| `manifest.json` | Update `strict_max_version` to `8.*` | REQUIRED |
| `date-fixer.js` | Localize success message (lines 117-118) | RECOMMENDED |
| `locale/en-US/date-fixer.ftl` | Add new localization strings | RECOMMENDED |
| `.github/workflows/main.yml` | Delete | REQUIRED |
| `.github/workflows/release-v7.yml` | Create (main branch) | REQUIRED |
| `.github/workflows/release-v8.yml` | Create (v8 branch) | REQUIRED |
| `bootstrap.js` | No changes needed | - |

---

## Post-Migration Tasks

- [ ] Update README.md with version selection guidance
- [ ] Add GitHub release notes for v8
- [ ] Announce Zotero 8 support to users
- [ ] Monitor for issue reports
- [ ] Update documentation screenshots if needed

---

## Resources

- [Zotero 8 for Developers](https://www.zotero.org/support/dev/zotero_8_for_developers)
- [Zotero 8 Beta Downloads](https://www.zotero.org/support/beta_builds)
- [Zotero Dev Mailing List](https://groups.google.com/g/zotero-dev)
- [Zotero Plugin Development Guide](https://gist.github.com/EwoutH/04c8df5a97963b5b46cec9f392ceb103)

---

## Summary

This migration plan provides a complete roadmap for updating the EndNote Date Fixer plugin to Zotero 8. The migration complexity is LOW, with minimal code changes required. The primary effort is in setting up the dual-version build/release workflow to continue supporting Zotero 7 users while adding Zotero 8 support.

**Key Deliverables:**
1. Updated `manifest.json` for Zotero 8 compatibility
2. Localized user-facing strings (recommended)
3. Dual-version GitHub Actions workflows
4. Comprehensive testing strategy

**Estimated Implementation Time:** 2-4 hours
