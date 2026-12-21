"""Explicit owner consent in synthetic tests that exercise downstream actions."""
from app.content.models import Access


def allow(service, item_id, *, ai=False, publish=False):
    repo = service.repository
    item = repo.get_content_item(item_id)
    return repo.change_access(item.id, item.updated_at,
                              Access(confidentiality="shareable", ai_allowed=ai, publication_allowed=publish))
