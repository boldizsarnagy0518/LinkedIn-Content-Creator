---
name: manage-content-workflow
description: Capture an idea or evidence, propose drafts, save revisions and return review to the author.
---

# Manage Content Workflow (Claude Code)

This project ships one host-independent workflow skill shared by Claude Code and Codex. Read and follow it in full before calling any ContentOps tool:

- `plugins/contentops-mcp/skills/manage-content-workflow/SKILL.md`
- its references in `plugins/contentops-mcp/skills/manage-content-workflow/references/`

In this repository the ContentOps tools come from the project `.mcp.json` server named `contentops`, so they appear as `mcp__contentops__contentops_*`. The server stores state in the same local database as the web workspace, so saved drafts appear at http://127.0.0.1:3000.

Do not edit application code while running the content workflow unless the user asks for a code change.
