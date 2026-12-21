from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Body, Depends, Header, HTTPException, Request

from app.content.dependencies import get_content_workflow_service
from app.content.knowledge import InputModel, Matches, Note, Notebook, Record, Search
from app.content.models import Access, ContentItemDetail
from app.content.service import ContentWorkflowService

router = APIRouter(tags=["owner notebook"])
Service = Annotated[ContentWorkflowService, Depends(get_content_workflow_service)]


def notebook(service: Service) -> Notebook:
    return Notebook(service.repository)


Book = Annotated[Notebook, Depends(notebook)]


class Update(InputModel):
    expected: datetime
    note: Note


class Permission(InputModel):
    expected: datetime
    access: Access


class Erase(InputModel):
    expected: datetime
    confirmation: Literal["TÖRLÉS"]


def owner(request: Request, x_owner_code: Annotated[str | None, Header()] = None):
    from app.content.api import check_owner_code
    check_owner_code(request, x_owner_code)


Owner = Depends(owner)


@router.post("/knowledge/search")
def search(filters: Search, book: Book) -> Matches:
    return book.search(filters)


@router.get("/knowledge/export")
def export(book: Book):
    return {"schema": "contentops.knowledge.v1", "classification": "confidential",
            "exported_at": datetime.now(UTC), "records": book.export()}


@router.get("/knowledge/{key}")
def get(key: str, book: Book) -> Record:
    return book.get(key)


@router.post("/knowledge")
def create(note: Note, book: Book):
    return book.ingest([note], preview=False)[0]


@router.post("/knowledge/import/{action}")
def load(action: Literal["preview", "confirm"], book: Book,
         notes: Annotated[list[Note], Body(min_length=1, max_length=50)]):
    if any(n.kind == "published_post" and "experienced_on" not in n.model_fields_set for n in notes):
        raise HTTPException(422, "A korábbi posztokhoz add meg a megjelenés dátumát.")
    return book.ingest(notes, preview=action == "preview")


@router.put("/knowledge/{key}")
def update(key: str, payload: Update, book: Book) -> Record:
    return book.update(key, payload.expected, payload.note)


@router.post("/knowledge/{key}/access", dependencies=[Owner])
def permissions(key: str, payload: Permission, book: Book) -> Record:
    return book.access(key, payload.expected, payload.access)


@router.post("/knowledge/{key}/erase", dependencies=[Owner])
def erase(key: str, payload: Erase, book: Book):
    book.delete(key, payload.expected)
    return {"deleted": True}


@router.post("/content-items/{key}/access", dependencies=[Owner])
def post_access(key: str, payload: Permission, service: Service) -> ContentItemDetail:
    return service.repository.change_access(key, payload.expected, payload.access)


@router.post("/content-items/{key}/erase", dependencies=[Owner])
def erase_post(key: str, payload: Erase, service: Service):
    service.repository.delete_content(key, payload.expected)
    return {"deleted": True}
