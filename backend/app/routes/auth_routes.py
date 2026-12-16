# pyrefly: ignore[missing-import]
from flask import Blueprint, request, jsonify, redirect
# pyrefly: ignore[missing-import]
from flask_jwt_extended import jwt_required, get_jwt_identity, create_access_token
from app.extensions import db
from app.models.user import User

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')
auth_root_bp = Blueprint('auth_root', __name__, url_prefix='/api')

@auth_bp.route('/register', methods=['POST'])
@auth_root_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json(silent=True) or request.form.to_dict() or request.values.to_dict() or {}
    username = str(data.get('username') or '').strip()
    email = str(data.get('email') or '').strip()
    password = str(data.get('password') or '').strip()
    role = str(data.get('role') or 'staff').strip()

    if not username or not email or not password:
        return jsonify({'success': False, 'message': 'Username, email, and password are required'}), 400

    if User.query.filter(User.username.ilike(username)).first():
        return jsonify({'success': False, 'message': 'Username already exists'}), 400

    if User.query.filter(User.email.ilike(email)).first():
        return jsonify({'success': False, 'message': 'Email already exists'}), 400

    user = User(username=username, email=email, role=role)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    return jsonify({'success': True, 'data': user.to_dict(), 'message': 'User registered successfully'}), 201


@auth_bp.route('/login', methods=['POST'])
@auth_root_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json(silent=True) or request.form.to_dict() or request.values.to_dict() or {}
    username_or_email = str(data.get('username') or data.get('email') or '').strip()
    password = str(data.get('password') or '').strip()

    if not username_or_email or not password:
        return jsonify({'success': False, 'message': 'Email/Username and password are required'}), 400

    user = User.query.filter(
        (User.username.ilike(username_or_email)) | (User.email.ilike(username_or_email))
    ).first()

    if not user or not user.check_password(password):
        return jsonify({'success': False, 'message': 'Invalid credentials'}), 401

    if not user.is_active:
        return jsonify({'success': False, 'message': 'Account is disabled'}), 403

    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={'role': user.role, 'username': user.username}
    )

    return jsonify({
        'success': True,
        'data': {
            'user': user.to_dict(),
            'access_token': access_token
        },
        'message': 'Login successful'
    }), 200


@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def get_current_user():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    if not user:
        return jsonify({'success': False, 'message': 'User not found'}), 404

    return jsonify({'success': True, 'data': user.to_dict(), 'message': 'User profile fetched'}), 200
