from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.geofence import point_in_polygon

router = APIRouter(prefix="/location", tags=["location"])


def find_serving_warehouse(db: Session, lat: float, lng: float) -> Optional[models.Warehouse]:
    """
    Shared by /location/resolve and /home - both need the exact same
    "which warehouse's geofence contains this point" logic, so it
    lives in one place rather than being copy-pasted.
    """
    warehouses = db.query(models.Warehouse).filter(models.Warehouse.is_active == True).all()  # noqa: E712
    for warehouse in warehouses:
        if point_in_polygon(lat, lng, warehouse.geofence):
            return warehouse
    return None


@router.post("/resolve", response_model=schemas.ResolveResponse)
def resolve_location(payload: schemas.ResolveRequest, db: Session = Depends(get_db)):
    """
    Given a user's lat/lng, find the warehouse whose geofence contains
    that point, using ONLY Location service's own local table - no
    network call to Warehouse service happens here, which is why this
    stays fast even if Warehouse service is temporarily down.
    """
    warehouse = find_serving_warehouse(db, payload.lat, payload.lng)

    if warehouse:
        return schemas.ResolveResponse(
            serviceable=True,
            warehouse_id=warehouse.id,
            warehouse_name=warehouse.name,
        )

    return schemas.ResolveResponse(serviceable=False)
