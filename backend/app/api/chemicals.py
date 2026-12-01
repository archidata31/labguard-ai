from backend.app.core.auth import get_current_user
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.models.chemical import Chemical
from backend.app.models.laboratory import Laboratory
from backend.app.schemas.chemical import ChemicalCreate, ChemicalResponse

router = APIRouter(
    prefix="/chemicals",
    tags=["Chemical Inventory"],
    dependencies=[Depends(get_current_user)]
)


@router.post("/", response_model=ChemicalResponse)
def create_chemical(
    chemical: ChemicalCreate,
    db: Session = Depends(get_db)
):
    laboratory = db.query(Laboratory).filter(
        Laboratory.id == chemical.laboratory_id
    ).first()

    if not laboratory:
        raise HTTPException(
            status_code=404,
            detail="Laboratory not found"
        )

    new_chemical = Chemical(**chemical.model_dump())

    db.add(new_chemical)
    db.commit()
    db.refresh(new_chemical)

    return new_chemical


@router.get("/", response_model=list[ChemicalResponse])
def get_chemicals(db: Session = Depends(get_db)):
    return db.query(Chemical).all()


@router.get("/{chemical_id}", response_model=ChemicalResponse)
def get_chemical(
    chemical_id: int,
    db: Session = Depends(get_db)
):
    chemical = db.query(Chemical).filter(
        Chemical.id == chemical_id
    ).first()

    if not chemical:
        raise HTTPException(
            status_code=404,
            detail="Chemical not found"
        )

    return chemical


@router.delete("/{chemical_id}")
def delete_chemical(
    chemical_id: int,
    db: Session = Depends(get_db)
):
    chemical = db.query(Chemical).filter(
        Chemical.id == chemical_id
    ).first()

    if not chemical:
        raise HTTPException(
            status_code=404,
            detail="Chemical not found"
        )

    db.delete(chemical)
    db.commit()

    return {"message": "Chemical deleted successfully"}
