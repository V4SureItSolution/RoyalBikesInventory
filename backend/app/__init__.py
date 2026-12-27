import os
import json
from decimal import Decimal

# pyrefly: ignore[missing-import]
from flask import Flask, jsonify
from flask_cors import CORS
from config import Config
from app.extensions import db, migrate, jwt, bcrypt

# pyrefly: ignore[missing-import]
from flask import Flask, jsonify
from flask_cors import CORS
from config import Config
from app.extensions import db, migrate, jwt, bcrypt


class CustomJSONEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, Decimal):
            return float(obj)
        return super().default(obj)

def create_app(config_name=None):
    if config_name is None:
        config_name = os.getenv('FLASK_ENV', 'development')

    app = Flask(__name__)
    print("Creating Flask App...")
    app.config.from_object(Config)
    app.json.cls = CustomJSONEncoder

    if config_name == 'testing':
        app.config['TESTING'] = True
        app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///:memory:'
        app.config['JWT_SECRET_KEY'] = 'test-jwt-secret-key'

    # Initialize database
    db.init_app(app)
    migrate.init_app(app, db)

    # Initialize JWT
    jwt.init_app(app)

    # Initialize Bcrypt
    bcrypt.init_app(app)

    # Enable CORS
    CORS(app, resources={r"/*": {"origins": "*"}}, supports_credentials=True)

    # Import models so Flask-Migrate detects them
    from app import models

    # Register Blueprints
    from app.routes.auth_routes import auth_bp, auth_root_bp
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

    app.register_blueprint(auth_bp)
    app.register_blueprint(auth_root_bp)
    app.register_blueprint(user_bp)
    app.register_blueprint(product_bp)
    app.register_blueprint(customer_bp)
    app.register_blueprint(receipt_bp)
    app.register_blueprint(voucher_bp)
    app.register_blueprint(rtn_payment_bp)
    app.register_blueprint(delivery_challan_bp)
    app.register_blueprint(booking_order_bp)
    app.register_blueprint(report_bp)
    app.register_blueprint(direct_stock_bp)
    app.register_blueprint(fitting_bp)
    app.register_blueprint(vendor_bp)
    app.register_blueprint(supplier_bp)
    app.register_blueprint(billing_bp)

    # Global Error Handlers
    @app.errorhandler(400)
    def bad_request_error(error):
        message = getattr(error, 'description', 'Bad Request')
        return jsonify({'success': False, 'message': message}), 400

    @app.errorhandler(404)
    def not_found_error(error):
        return jsonify({'success': False, 'message': 'API endpoint not found'}), 404

    @app.errorhandler(500)
    def internal_error(error):
        db.session.rollback()
        return jsonify({'success': False, 'message': 'Internal server error'}), 500

    # Health Check Route
    @app.route('/api/health', methods=['GET'])
    def health_check():
        return {
            "status": "online",
            "app": "RoyalBikes API",
            "version": "1.0.0"
        }, 200

    # Auto DB table initialization
    with app.app_context():
        db.create_all()
        from app.models.fitting import ensure_fitting_columns
        from app.models.vendor import ensure_default_vendors
        ensure_fitting_columns()
        ensure_default_vendors()

    return app