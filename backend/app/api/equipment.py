from backend.app.core.auth import get_current_user
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.models import Equipment, Laboratory
from backend.app.schemas.equipment import (
    EquipmentCreate,
    EquipmentResponse
)

router = APIRouter(
    prefix="/equipment",
    tags=["Equipment"],
    dependencies=[Depends(get_current_user)]
)


@router.post("/", response_model=EquipmentResponse)
def create_equipment(
    equipment: EquipmentCreate,
    db: Session = Depends(get_db)
):
    lab = db.query(Laboratory).filter(
        Laboratory.id == equipment.laboratory_id
    ).first()

    if not lab:
        raise HTTPException(
            status_code=404,
            detail="Laboratory not found"
        )

    if equipment.serial_number:
        existing = db.query(Equipment).filter(
            Equipment.serial_number == equipment.serial_number
        ).first()

        if existing:
            raise HTTPException(
                status_code=409,
                detail="Serial number already exists"
            )

    new_equipment = Equipment(**equipment.model_dump())
    db.add(new_equipment)
    db.commit()
    db.refresh(new_equipment)

    return new_equipment


@router.get("/", response_model=list[EquipmentResponse])
def get_equipment(db: Session = Depends(get_db)):
    return db.query(Equipment).all()


@router.get("/{equipment_id}", response_model=EquipmentResponse)
def get_equipment_by_id(
    equipment_id: int,
    db: Session = Depends(get_db)
):
    item = db.query(Equipment).filter(
        Equipment.id == equipment_id
    ).first()

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Equipment not found"
        )

    return item


@router.put("/{equipment_id}", response_model=EquipmentResponse)
def update_equipment(
    equipment_id: int,
    updated_data: EquipmentCreate,
    db: Session = Depends(get_db)
):
    item = db.query(Equipment).filter(
        Equipment.id == equipment_id
    ).first()

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Equipment not found"
        )

    lab = db.query(Laboratory).filter(
        Laboratory.id == updated_data.laboratory_id
    ).first()

    if not lab:
        raise HTTPException(
            status_code=404,
            detail="Laboratory not found"
        )

    if updated_data.serial_number:
        duplicate = db.query(Equipment).filter(
            Equipment.serial_number == updated_data.serial_number,
            Equipment.id != equipment_id
        ).first()

        if duplicate:
            raise HTTPException(
                status_code=409,
                detail="Serial number already exists"
            )

    for key, value in updated_data.model_dump().items():
        setattr(item, key, value)

    db.commit()
    db.refresh(item)

    return item


@router.delete("/{equipment_id}")
def delete_equipment(
    equipment_id: int,
    db: Session = Depends(get_db)
):
    item = db.query(Equipment).filter(
        Equipment.id == equipment_id
    ).first()

    if not item:
        raise HTTPException(
            status_code=404,
            detail="Equipment not found"
        )

    db.delete(item)
    db.commit()

    return {"message": "Equipment deleted successfully"}
