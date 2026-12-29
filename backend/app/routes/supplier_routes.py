import re
# pyrefly: ignore[missing-import]
from flask import Blueprint, request, jsonify
from app.extensions import db
from app.models.supplier import Supplier, SupplierModelPart

supplier_bp = Blueprint('suppliers', __name__, url_prefix='/api/suppliers')


def _normalize_text(value):
    return ' '.join(str(value or '').strip().split())


def _is_valid_phone(phone):
    return bool(re.fullmatch(r'\d{10}', str(phone or '').strip()))


def _sync_supplier_model_parts(supplier, raw_model_parts):
    """Replace supplier model-part mappings with deduplicated (bike_model, part_name) pairs."""
    if raw_model_parts is None:
        return
    if not isinstance(raw_model_parts, list):
        return

    SupplierModelPart.query.filter_by(supplier_id=supplier.id).delete()
    db.session.flush()

    seen_models = {}
    seen_pairs = set()

    for entry in raw_model_parts:
        if not isinstance(entry, dict):
            continue
        raw_model = _normalize_text(entry.get('bike_model') or entry.get('model'))
        if not raw_model:
            continue
        model_key = raw_model.lower()
        canonical_model = seen_models.setdefault(model_key, raw_model)

        raw_parts = entry.get('parts') or entry.get('part_names') or []
        if isinstance(raw_parts, str):
            raw_parts = [p.strip() for p in raw_parts.split(',') if p.strip()]
        if not isinstance(raw_parts, list):
            continue

        for p in raw_parts:
            part_name = _normalize_text(p)
            if not part_name:
                continue
            pair_key = (model_key, part_name.lower())
            if pair_key in seen_pairs:
                continue
            seen_pairs.add(pair_key)
            db.session.add(SupplierModelPart(
                supplier_id=supplier.id,
                bike_model=canonical_model,
                part_name=part_name,
            ))


@supplier_bp.route('', methods=['GET'])
def get_suppliers():
    try:
        search = request.args.get('search', '').strip().lower()
        query = Supplier.query
        if search:
            query = query.filter(
                (Supplier.name.ilike(f'%{search}%')) |
                (Supplier.phone.ilike(f'%{search}%')) |
                (Supplier.contact_person.ilike(f'%{search}%')) |
                (Supplier.remarks.ilike(f'%{search}%'))
            )
        suppliers = query.order_by(Supplier.name.asc()).all()
        return jsonify({
            'success': True,
            'data': [s.to_dict() for s in suppliers],
            'total': len(suppliers)
        }), 200
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


@supplier_bp.route('/<int:supplier_id>', methods=['GET'])
def get_supplier(supplier_id):
    supplier = Supplier.query.get(supplier_id)
    if not supplier:
        return jsonify({'success': False, 'message': 'Supplier not found'}), 404
    return jsonify({
        'success': True,
        'data': supplier.to_dict()
    }), 200


@supplier_bp.route('', methods=['POST'])
def create_supplier():
    try:
        data = request.get_json() or {}
        name = _normalize_text(data.get('name'))
        phone = str(data.get('phone') or '').strip()
        contact_person = str(data.get('contact_person') or '').strip()
        remarks = str(data.get('remarks') or '').strip()

        if not name:
            return jsonify({'success': False, 'message': 'Supplier Name is required'}), 400
        if not phone:
            return jsonify({'success': False, 'message': 'Phone Number is required'}), 400
        if not _is_valid_phone(phone):
            return jsonify({'success': False, 'message': 'Phone Number must be exactly 10 digits'}), 400

        existing = Supplier.query.filter(db.func.lower(Supplier.name) == name.lower()).first()
        if existing:
            return jsonify({
                'success': False,
                'message': f'Supplier "{existing.name}" already exists'
            }), 409

        supplier = Supplier(
            name=name,
            phone=phone,
            contact_person=contact_person,
            remarks=remarks,
        )
        db.session.add(supplier)
        db.session.flush()

        if 'model_parts' in data:
            _sync_supplier_model_parts(supplier, data.get('model_parts'))

        db.session.commit()
        return jsonify({
            'success': True,
            'data': supplier.to_dict(),
            'message': f'Supplier "{supplier.name}" saved successfully'
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@supplier_bp.route('/<int:supplier_id>', methods=['PUT'])
def update_supplier(supplier_id):
    try:
        supplier = Supplier.query.get(supplier_id)
        if not supplier:
            return jsonify({'success': False, 'message': 'Supplier not found'}), 404

        data = request.get_json() or {}
        name = _normalize_text(data.get('name') if 'name' in data else supplier.name)
        phone = str(data.get('phone') if 'phone' in data else supplier.phone or '').strip()

        if not name:
            return jsonify({'success': False, 'message': 'Supplier Name is required'}), 400
        if not phone:
            return jsonify({'success': False, 'message': 'Phone Number is required'}), 400
        if not _is_valid_phone(phone):
            return jsonify({'success': False, 'message': 'Phone Number must be exactly 10 digits'}), 400

        duplicate = Supplier.query.filter(
            db.func.lower(Supplier.name) == name.lower(),
            Supplier.id != supplier_id
        ).first()
        if duplicate:
            return jsonify({
                'success': False,
                'message': f'Supplier "{duplicate.name}" already exists'
            }), 409

        supplier.name = name
        supplier.phone = phone
        if 'contact_person' in data:
            supplier.contact_person = str(data.get('contact_person') or '').strip()
        if 'remarks' in data:
            supplier.remarks = str(data.get('remarks') or '').strip()

        if 'model_parts' in data:
            _sync_supplier_model_parts(supplier, data.get('model_parts'))

        db.session.commit()
        return jsonify({
            'success': True,
            'data': supplier.to_dict(),
            'message': f'Supplier "{supplier.name}" updated successfully'
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@supplier_bp.route('/<int:supplier_id>/model-parts', methods=['PUT'])
def update_supplier_model_parts(supplier_id):
    try:
        supplier = Supplier.query.get(supplier_id)
        if not supplier:
            return jsonify({'success': False, 'message': 'Supplier not found'}), 404

        data = request.get_json() or {}
        raw_model_parts = data.get('model_parts')
        if raw_model_parts is None or not isinstance(raw_model_parts, list):
            return jsonify({'success': False, 'message': 'model_parts list is required'}), 400

        _sync_supplier_model_parts(supplier, raw_model_parts)
        db.session.commit()
        return jsonify({
            'success': True,
            'data': supplier.to_dict(),
            'message': f'Bike models & supplied parts updated for "{supplier.name}"'
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@supplier_bp.route('/<int:supplier_id>', methods=['DELETE'])
def delete_supplier(supplier_id):
    try:
        supplier = Supplier.query.get(supplier_id)
        if not supplier:
            return jsonify({'success': False, 'message': 'Supplier not found'}), 404

        db.session.delete(supplier)
        db.session.commit()
        return jsonify({
            'success': True,
            'message': f'Supplier "{supplier.name}" deleted successfully'
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
