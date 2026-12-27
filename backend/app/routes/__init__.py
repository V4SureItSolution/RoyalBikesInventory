from app.routes.auth_routes import auth_bp
from app.routes.user_routes import user_bp
from app.routes.product_routes import product_bp
from app.routes.customer_routes import customer_bp
from app.routes.receipt_routes import receipt_bp
from app.routes.voucher_routes import voucher_bp
from app.routes.rtn_payment_routes import rtn_payment_bp
from app.routes.delivery_challan_routes import delivery_challan_bp
from app.routes.booking_order_routes import booking_order_bp
from app.routes.report_routes import report_bp
from app.routes.direct_stock_routes import direct_stock_bp
from app.routes.fitting_routes import fitting_bp
from app.routes.vendor_routes import vendor_bp
from app.routes.supplier_routes import supplier_bp
from app.routes.billing_routes import billing_bp

__all__ = [
    'auth_bp', 'user_bp', 'product_bp', 'customer_bp',
    'receipt_bp', 'voucher_bp', 'rtn_payment_bp',
    'delivery_challan_bp', 'booking_order_bp', 'report_bp',
    'direct_stock_bp', 'fitting_bp', 'vendor_bp', 'supplier_bp', 'billing_bp'
]
