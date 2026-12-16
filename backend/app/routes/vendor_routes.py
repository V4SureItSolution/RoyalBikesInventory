# pyrefly: ignore[missing-import]
from flask import Blueprint, request, jsonify
from app.extensions import db
from app.models.vendor import Vendor, ensure_default_vendors

vendor_bp = Blueprint('vendors', __name__, url_prefix='/api/vendors')


@vendor_bp.route('', methods=['GET'])
def get_vendors():
    try:
        ensure_default_vendors()
        search = request.args.get('search', '').strip().lower()
        query = Vendor.query
        if search:
            query = query.filter(
                (Vendor.name.ilike(f'%{search}%')) |
                (Vendor.phone.ilike(f'%{search}%')) |
                (Vendor.city.ilike(f'%{search}%'))
            )
        vendors = query.order_by(Vendor.name.asc()).all()
        return jsonify({
            'success': True,
            'data': [v.to_dict() for v in vendors],
            'total': len(vendors)
        }), 200
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


@vendor_bp.route('', methods=['POST'])
def create_vendor():
    try:
        ensure_default_vendors()
        data = request.get_json() or {}
        name = str(data.get('name') or '').strip().upper()
        if not name:
            return jsonify({'success': False, 'message': 'Vendor name is required'}), 400

        existing = Vendor.query.filter(Vendor.name.ilike(name)).first()
        if existing:
            return jsonify({
                'success': True,
                'data': existing.to_dict(),
                'message': f'Vendor "{existing.name}" already exists'
            }), 200

        vendor = Vendor(
            name=name,
            phone=str(data.get('phone') or '').strip(),
            city=str(data.get('city') or '').strip(),
            gstin=str(data.get('gstin') or '').strip(),
            address=str(data.get('address') or '').strip(),
        )
        db.session.add(vendor)
        db.session.commit()
        return jsonify({
            'success': True,
            'data': vendor.to_dict(),
            'message': f'Vendor "{vendor.name}" saved successfully'
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@vendor_bp.route('/<int:vendor_id>', methods=['PUT'])
def update_vendor(vendor_id):
    try:
        vendor = Vendor.query.get_or_404(vendor_id)
        data = request.get_json() or {}
        if 'name' in data and str(data['name']).strip():
            vendor.name = str(data['name']).strip().upper()
        if 'phone' in data:
            vendor.phone = str(data['phone'] or '').strip()
        if 'city' in data:
            vendor.city = str(data['city'] or '').strip()
        if 'gstin' in data:
            vendor.gstin = str(data['gstin'] or '').strip()
        if 'address' in data:
            vendor.address = str(data['address'] or '').strip()
        db.session.commit()
        return jsonify({'success': True, 'data': vendor.to_dict(), 'message': 'Vendor updated'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@vendor_bp.route('/<int:vendor_id>', methods=['DELETE'])
def delete_vendor(vendor_id):
    try:
        vendor = Vendor.query.get_or_404(vendor_id)
        db.session.delete(vendor)
        db.session.commit()
        return jsonify({'success': True, 'message': 'Vendor deleted'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
