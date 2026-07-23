from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database.connection import get_db
from models.cartmodel import CartModel
from schemas.cartschema import CartCreateSchema, CartUpdateSchema
from core.authentication import get_current_user
from services import get_product_and_inventory, get_inventory

router = APIRouter(
    prefix="/cart",
    tags=["Cart"]
)
# =====================================================
# Add Product to Cart
# =====================================================

@router.post("/add", status_code=status.HTTP_201_CREATED)
async def add_to_cart(
    cart: CartCreateSchema,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    product_response, inventory_response = await get_product_and_inventory(
        cart.product_id
    )

    if product_response.status_code != 200:
        raise HTTPException(
            status_code=404,
            detail="Product service unavailable."
        )

    if inventory_response.status_code != 200:
        raise HTTPException(
            status_code=404,
            detail="Inventory service unavailable."
        )

    product = product_response.json()
    inventory = inventory_response.json()

    price = Decimal(str(product["price"]))
    available_stock = inventory["stock"]

    existing_cart = db.query(CartModel).filter(
        CartModel.user_id == current_user["id"],
        CartModel.product_id == cart.product_id
    ).first()

    if existing_cart:

        new_quantity = existing_cart.quantity + cart.quantity

        if new_quantity > available_stock:
            raise HTTPException(
                status_code=400,
                detail=f"Only {available_stock} items available in stock."
            )

        existing_cart.quantity = new_quantity
        existing_cart.price = price

        db.commit()
        db.refresh(existing_cart)

        return {
            "message": "Cart updated successfully."
        }

    if cart.quantity > available_stock:
        raise HTTPException(
            status_code=400,
            detail=f"Only {available_stock} items available in stock."
        )

    cart_item = CartModel(
        user_id=current_user["id"],
        product_id=cart.product_id,
        quantity=cart.quantity,
        price=price
    )

    db.add(cart_item)
    db.commit()
    db.refresh(cart_item)

    return {
        "message": "Product added successfully."
    }


# =====================================================
# Get Cart
# =====================================================

@router.get("/")
async def get_cart(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    cart_items = db.query(CartModel).filter(
        CartModel.user_id == current_user["id"]
    ).all()

    response = []

    total_items = 0
    total_price = Decimal("0.00")

    for item in cart_items:

        subtotal = item.price * item.quantity

        response.append({
            "product_id": item.product_id,
            "price": float(item.price),
            "quantity": item.quantity,
            "subtotal": float(subtotal)
        })

        total_items += item.quantity
        total_price += subtotal

    return {
        "cart_items": response,
        "total_items": total_items,
        "total_price": float(total_price)
    }


# =====================================================
# Update Quantity
# =====================================================

@router.put("/update/{product_id}")
async def update_cart(
    product_id: int,
    cart: CartUpdateSchema,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    cart_item = db.query(CartModel).filter(
        CartModel.user_id == current_user["id"],
        CartModel.product_id == product_id
    ).first()

    if not cart_item:
        raise HTTPException(
            status_code=404,
            detail="Cart item not found."
        )

    inventory_response = await get_inventory(product_id)

    if inventory_response.status_code != 200:
        raise HTTPException(
            status_code=404,
            detail="Inventory service unavailable."
        )

    available_stock = inventory_response.json()["stock"]

    if cart.quantity > available_stock:
        raise HTTPException(
            status_code=400,
            detail=f"Only {available_stock} items available in stock."
        )

    cart_item.quantity = cart.quantity

    db.commit()
    db.refresh(cart_item)

    return {
        "message": "Cart updated successfully."
    }


# =====================================================
# Remove Product
# =====================================================

@router.delete("/remove/{product_id}")
async def remove_cart_item(
    product_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    cart_item = db.query(CartModel).filter(
        CartModel.user_id == current_user["id"],
        CartModel.product_id == product_id
    ).first()

    if not cart_item:
        raise HTTPException(
            status_code=404,
            detail="Cart item not found."
        )

    db.delete(cart_item)
    db.commit()

    return {
        "message": "Product removed successfully."
    }


# =====================================================
# Clear Cart
# =====================================================

@router.delete("/clear")
async def clear_cart(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    db.query(CartModel).filter(
        CartModel.user_id == current_user["id"]
    ).delete()

    db.commit()

    return {
        "message": "Cart cleared successfully."
    }