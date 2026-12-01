from fastapi import Depends
from backend.app.core.auth import get_current_user
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.models import Laboratory
from backend.app.schemas.laboratory import (
    LaboratoryCreate,
    LaboratoryResponse
)

router = APIRouter(
    prefix="/laboratories",
    tags=["Laboratories"],
    dependencies=[Depends(get_current_user)]
)

@router.post("/", response_model=LaboratoryResponse)
def create_laboratory(
    laboratory: LaboratoryCreate,
    db: Session = Depends(get_db)
):
    new_lab = Laboratory(**laboratory.model_dump())
    db.add(new_lab)
    db.commit()
    db.refresh(new_lab)
    return new_lab


@router.get("/", response_model=list[LaboratoryResponse])
def get_laboratories(db: Session = Depends(get_db)):
    return db.query(Laboratory).all()


@router.get("/{lab_id}", response_model=LaboratoryResponse)
def get_laboratory(
    lab_id: int,
    db: Session = Depends(get_db)
):
    lab = db.query(Laboratory).filter(
        Laboratory.id == lab_id
    ).first()

    if not lab:
        raise HTTPException(status_code=404, detail="Laboratory not found")

    return lab


@router.put("/{lab_id}", response_model=LaboratoryResponse)
def update_laboratory(
    lab_id: int,
    updated_data: LaboratoryCreate,
    db: Session = Depends(get_db)
):
    lab = db.query(Laboratory).filter(
        Laboratory.id == lab_id
    ).first()

    if not lab:
        raise HTTPException(status_code=404, detail="Laboratory not found")

    for key, value in updated_data.model_dump().items():
        setattr(lab, key, value)

    db.commit()
    db.refresh(lab)
    return lab


@router.delete("/{lab_id}")
def delete_laboratory(
    lab_id: int,
    db: Session = Depends(get_db)
):
    lab = db.query(Laboratory).filter(
        Laboratory.id == lab_id
    ).first()

    if not lab:
        raise HTTPException(status_code=404, detail="Laboratory not found")

    db.delete(lab)
    db.commit()

    return {"message": "Laboratory deleted successfully"}
