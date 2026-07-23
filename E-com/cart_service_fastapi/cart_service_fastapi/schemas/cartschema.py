from pydantic import BaseModel, Field, field_validator
from decimal import Decimal
from uuid import UUID
from datetime import datetime


# -----------------------------
# Add Product to Cart
# -----------------------------
class CartCreateSchema(BaseModel):
    product_id: int
    quantity: int

    @field_validator("quantity")
    @classmethod
    def validate_quantity(cls, value):
        if value <= 0:
            raise ValueError("Quantity must be greater than 0.")
        return value


# -----------------------------
# Update Quantity
# -----------------------------
class CartUpdateSchema(BaseModel):
    quantity: int

    @field_validator("quantity")
    @classmethod
    def validate_quantity(cls, value):
        if value <= 0:
            raise ValueError("Quantity must be greater than 0.")
        return value


# -----------------------------
# Response Schema
# -----------------------------
class CartResponseSchema(BaseModel):
    id: UUID
    user_id: int
    product_id: int
    price: Decimal
    quantity: int
    subtotal: Decimal
    created_at: datetime

    model_config = {
        "from_attributes": True
    }