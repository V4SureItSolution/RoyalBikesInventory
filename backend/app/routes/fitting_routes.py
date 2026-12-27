from datetime import datetime
from typing import TypedDict
from flask import Blueprint, request, jsonify
from app.extensions import db
from app.models.fitting import Fitting, FittingItem, FittingStock, normalize_particulars_key, compute_stock_alert
from app.models.product import Product
from app.models.supplier import Supplier

fitting_bp = Blueprint('fittings', __name__, url_prefix='/api/fittings')


def _to_float(val, default=0.0):
    try:
        if val is None or val == '':
            return default
        return float(val)
    except (ValueError, TypeError):
        return default


def _parse_date(date_str):
    if not date_str:
        return None
    s = str(date_str).strip()
    for fmt in ('%d-%m-%Y', '%Y-%m-%d', '%d/%m/%Y', '%Y/%m/%d'):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def _generate_fitting_no():
    year = datetime.now().year
    prefix = f"FIT-{year}-"
    existing = Fitting.query.filter(Fitting.fitting_no.like(f"{prefix}%")).order_by(Fitting.id.desc()).all()
    max_num = 0
    for row in existing:
        try:
            num = int(row.fitting_no.split('-')[-1])
            if num > max_num:
                max_num = num
        except (ValueError, IndexError):
            continue
    return f"{prefix}{max_num + 1:03d}"


def _generate_bill_no():
    year = datetime.now().year
    prefix = f"FB-{year}-"
    existing = Fitting.query.filter(Fitting.bill_no.like(f"{prefix}%")).order_by(Fitting.id.desc()).all()
    max_num = 0
    for row in existing:
        if not row.bill_no:
            continue
        try:
            num = int(row.bill_no.split('-')[-1])
            if num > max_num:
                max_num = num
        except (ValueError, IndexError):
            continue
    return f"{prefix}{max_num + 1:03d}"


def _format_qty_label(val):
    num = round(float(val or 0.0), 2)
    return str(int(num)) if num == int(num) else str(num)


def _ensure_product_exists(particulars, sell_price=0.0, qty=0.0):
    """Ensure a Product record exists for newly entered Fitting part names."""
    clean_name = ' '.join(str(particulars or '').strip().split())
    if not clean_name:
        return
    existing = Product.query.filter(db.func.lower(Product.name) == clean_name.lower()).first()
    if not existing:
        db.session.add(Product(
            name=clean_name,
            brand='Royal Bikes',
            category='Fitting',
            price=round(max(0.0, float(sell_price or 0.0)), 2),
            stock=max(0, int(round(float(qty or 0.0)))),
            is_available=True
        ))


def _get_or_create_stock(particulars, lock=False):
    clean_name = ' '.join(str(particulars or '').strip().split())
    key = normalize_particulars_key(clean_name)
    query = FittingStock.query.filter_by(particulars_key=key)
    if lock:
        query = query.with_for_update()
    stock = query.first()
    if not stock:
        stock = FittingStock(
            particulars_key=key,
            particulars=clean_name,
            total_purchased=0.0,
            total_billed=0.0,
            available_qty=0.0,
            min_stock_level=5.0,
            stock_alert='OUT_OF_STOCK'
        )
        db.session.add(stock)
        db.session.flush()
    return stock


def _serialize_fitting(fitting, stock_map=None):
    payload = fitting.to_dict()
    key = normalize_particulars_key(payload.get('particulars'))
    if stock_map is not None and key in stock_map:
        st = stock_map[key]
        payload['available_stock'] = st['available_qty']
        payload['min_stock_level'] = st['min_stock_level']
        payload['stock_alert'] = st['stock_alert']
    else:
        stock = FittingStock.query.filter_by(particulars_key=key).first() if key else None
        if stock:
            sd = stock.to_dict()
            payload['available_stock'] = sd['available_qty']
            payload['min_stock_level'] = sd['min_stock_level']
            payload['stock_alert'] = sd['stock_alert']
        else:
            payload['available_stock'] = 0.0
            payload['min_stock_level'] = 5.0
            payload['stock_alert'] = 'OUT_OF_STOCK'
    return payload


class _ParsedEntryFields(TypedDict):
    particulars: str
    quantity: float
    purchased_qty: float
    discount: float
    buy_price: float
    sell_price: float
    amount: float
    purchase_amount: float
    total_sell_price: float


def _extract_entry_fields(data, existing=None) -> tuple[_ParsedEntryFields | None, str | None]:
    """Extract and validate simple purchase entry fields (with fallback for items array)."""
    raw_items = data.get('items')
    if isinstance(raw_items, list) and len(raw_items) > 0 and not data.get('particulars'):
        first = raw_items[0]
        particulars = str(first.get('particulars') or '').strip()
        quantity = _to_float(first.get('qty'), 0.0)
        discount = max(0.0, _to_float(first.get('disc'), 0.0))
        buy_price = max(0.0, _to_float(first.get('buy_price'), 0.0))
        sell_price = max(0.0, _to_float(first.get('sell_price'), 0.0))
        raw_amount = _to_float(first.get('amount'), 0.0)
    else:
        particulars = str(
            data.get('particulars') if 'particulars' in data else (existing.particulars if existing else '')
        ).strip()
        quantity = _to_float(
            data.get('quantity') if 'quantity' in data else (
                data.get('purchased_qty') if 'purchased_qty' in data else (existing.quantity if existing else 0.0)
            ),
            0.0
        )
        discount = max(0.0, _to_float(
            data.get('discount') if 'discount' in data else (
                data.get('disc') if 'disc' in data else (existing.discount if existing else 0.0)
            ),
            0.0
        ))
        buy_price = max(0.0, _to_float(
            data.get('buy_price') if 'buy_price' in data else (existing.buy_price if existing else 0.0),
            0.0
        ))
        sell_price = max(0.0, _to_float(
            data.get('sell_price') if 'sell_price' in data else (existing.sell_price if existing else 0.0),
            0.0
        ))
        raw_amount = max(0.0, _to_float(
            data.get('amount') if 'amount' in data else (existing.amount if existing else 0.0),
            0.0
        ))

    if not particulars:
        return None, 'Particulars (Product Name) is required'
    if quantity <= 0:
        return None, 'Quantity must be greater than 0'

    computed_amount = round(max(0.0, (quantity * sell_price) - discount), 2)
    if sell_price == 0.0 and raw_amount > 0.0:
        computed_amount = round(raw_amount, 2)

    purchase_amount = round(quantity * buy_price, 2)

    return {
        'particulars': particulars,
        'quantity': quantity,
        'purchased_qty': quantity,
        'discount': round(discount, 2),
        'buy_price': round(buy_price, 2),
        'sell_price': round(sell_price, 2),
        'amount': computed_amount,
        'purchase_amount': purchase_amount,
        'total_sell_price': round(quantity * sell_price, 2),
    }, None


def _sync_single_item(fitting, qty_for_item, selling_amt):
    """Keep fitting_items synchronized for detail views & printable invoices."""
    fitting.items.clear()
    db.session.flush()
    fitting.items.append(FittingItem(
        s_no=1,
        particulars=fitting.particulars,
        qty=qty_for_item,
        disc=fitting.discount,
        amount=selling_amt,
        buy_price=fitting.buy_price,
        sell_price=fitting.sell_price
    ))


def _apply_billing_totals(fitting):
    """Recalculate tax, grand_total, and balance_amount on a Fitting instance."""
    base_selling = round(_to_float(fitting.selling_amount or fitting.subtotal_amount, 0.0), 2)
    extra_disc = max(0.0, _to_float(fitting.extra_discount, 0.0))
    gst_pct = max(0.0, _to_float(fitting.gst_percent, 0.0))
    taxable = max(0.0, base_selling - extra_disc)
    tax_amount = round(taxable * gst_pct / 100.0, 2)
    grand_total = round(taxable + tax_amount, 2)
    paid = max(0.0, _to_float(fitting.paid_amount, grand_total if fitting.status == 'Billed' else 0.0))
    balance = round(max(0.0, grand_total - paid), 2)

    fitting.tax_amount = tax_amount
    fitting.grand_total = grand_total
    fitting.paid_amount = paid
    fitting.balance_amount = balance


def _recalculate_all_stocks():
    """Ensure FittingStock totals match actual Fitting purchases and confirmed Billing/Fitting sales."""
    from app.routes.billing_routes import _sync_fitting_stocks
    _sync_fitting_stocks()
    db.session.commit()


@fitting_bp.route('/stock', methods=['GET'])
def get_fitting_stocks():
    try:
        _recalculate_all_stocks()
        stocks = FittingStock.query.order_by(FittingStock.particulars.asc()).all()

        # Map each particulars_key to distinct bike models from Fitting entries (latest first)
        models_by_key: dict[str, list[str]] = {}
        seen_model_keys: dict[str, set[str]] = {}
        for f in Fitting.query.order_by(Fitting.id.desc()).all():
            p_key = normalize_particulars_key(f.particulars)
            m_name = ' '.join(str(f.model or f.vehicle_model or '').strip().split())
            if not p_key or not m_name:
                continue
            m_lower = m_name.lower()
            if p_key not in models_by_key:
                models_by_key[p_key] = []
                seen_model_keys[p_key] = set()
            if m_lower not in seen_model_keys[p_key]:
                seen_model_keys[p_key].add(m_lower)
                models_by_key[p_key].append(m_name)

        # Fallback to SupplierModelPart for any stock item without a model on Fitting
        from app.models.supplier import SupplierModelPart
        for mp in SupplierModelPart.query.all():
            p_key = normalize_particulars_key(mp.part_name)
            m_name = ' '.join(str(mp.bike_model or '').strip().split())
            if not p_key or not m_name or p_key in models_by_key:
                continue
            models_by_key[p_key] = [m_name]

        enriched = []
        for s in stocks:
            item = s.to_dict()
            part_models = models_by_key.get(s.particulars_key, [])
            item['models'] = part_models
            item['model'] = part_models[0] if part_models else 'General'
            enriched.append(item)

        return jsonify({
            'success': True,
            'data': enriched,
            'total': len(enriched)
        }), 200
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


@fitting_bp.route('/stock/<int:stock_id>', methods=['PUT'])
def update_fitting_stock_threshold(stock_id):
    try:
        stock = FittingStock.query.get_or_404(stock_id)
        data = request.get_json() or {}
        if 'min_stock_level' not in data:
            return jsonify({'success': False, 'message': 'min_stock_level is required'}), 400
        min_lvl = _to_float(data.get('min_stock_level'), -1.0)
        if min_lvl < 0:
            return jsonify({'success': False, 'message': 'Minimum stock level cannot be negative'}), 400

        stock.min_stock_level = round(min_lvl, 2)
        stock.refresh_alert()
        db.session.commit()
        return jsonify({
            'success': True,
            'data': stock.to_dict(),
            'message': f'Minimum stock level updated to {_format_qty_label(min_lvl)} for {stock.particulars}'
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@fitting_bp.route('', methods=['GET'])
def get_fittings():
    try:
        _recalculate_all_stocks()
        search = request.args.get('search', '').strip().lower()
        status = request.args.get('status', '').strip()
        from_date = _parse_date(request.args.get('from_date', ''))
        to_date = _parse_date(request.args.get('to_date', ''))

        query = Fitting.query
        if status and status.upper() != 'ALL':
            query = query.filter(Fitting.status == status)

        fittings = query.order_by(Fitting.id.desc()).all()
        stock_map = {
            s.particulars_key: s.to_dict()
            for s in FittingStock.query.all()
        }

        filtered = []
        for f in fittings:
            if from_date or to_date:
                f_date = _parse_date(f.fitting_date)
                if f_date:
                    if from_date and f_date < from_date:
                        continue
                    if to_date and f_date > to_date:
                        continue

            if search:
                item_match = any(search in (it.particulars or '').lower() for it in f.items)
                meta_match = (
                    search in (f.fitting_no or '').lower() or
                    search in (f.bill_no or '').lower() or
                    search in (f.supplier_name or '').lower() or
                    search in (f.phone_number or '').lower() or
                    search in (f.model or '').lower() or
                    search in (f.particulars or '').lower() or
                    search in (f.customer_name or '').lower() or
                    search in (f.customer_phone or '').lower() or
                    search in (f.vehicle_model or '').lower() or
                    search in (f.status or '').lower()
                )
                if not (item_match or meta_match):
                    continue

            filtered.append(_serialize_fitting(f, stock_map))

        return jsonify({
            'success': True,
            'data': filtered,
            'total': len(filtered)
        }), 200
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


@fitting_bp.route('/<int:fitting_id>', methods=['GET'])
def get_fitting(fitting_id):
    _recalculate_all_stocks()
    fitting = Fitting.query.get_or_404(fitting_id)
    return jsonify({
        'success': True,
        'data': _serialize_fitting(fitting)
    }), 200


@fitting_bp.route('', methods=['POST'])
def create_fitting():
    try:
        data = request.get_json() or {}
        parsed, err = _extract_entry_fields(data)
        if err or parsed is None:
            return jsonify({'success': False, 'message': err or 'Invalid entry fields'}), 400

        fitting_no = str(data.get('fitting_no') or '').strip() or _generate_fitting_no()
        if Fitting.query.filter_by(fitting_no=fitting_no).first():
            fitting_no = _generate_fitting_no()

        today_str = datetime.now().strftime('%d-%m-%Y')
        raw_supplier_id = data.get('supplier_id')
        supplier_id = None
        if raw_supplier_id not in (None, ''):
            try:
                supplier_id = int(raw_supplier_id)
            except (ValueError, TypeError):
                supplier_id = None

        supplier_obj = Supplier.query.get(supplier_id) if supplier_id else None
        supplier_name = str(data.get('supplier_name') or (supplier_obj.name if supplier_obj else '')).strip()
        phone_number = str(
            data.get('phone_number') or data.get('customer_phone') or (supplier_obj.phone if supplier_obj else '')
        ).strip()
        model = str(data.get('model') or data.get('vehicle_model') or '').strip()
        customer_name = str(data.get('customer_name') or '').strip() or 'Walk-in Customer'

        fitting = Fitting(
            fitting_no=fitting_no,
            fitting_date=str(data.get('fitting_date') or today_str).strip(),
            supplier_id=supplier_obj.id if supplier_obj else supplier_id,
            supplier_name=supplier_name,
            phone_number=phone_number,
            model=model,
            particulars=parsed['particulars'],
            quantity=parsed['quantity'],
            purchased_qty=parsed['purchased_qty'],
            billed_qty=0.0,
            discount=parsed['discount'],
            amount=parsed['amount'],
            buy_price=parsed['buy_price'],
            sell_price=parsed['sell_price'],
            purchase_amount=parsed['purchase_amount'],
            selling_amount=parsed['amount'],
            customer_name=customer_name,
            customer_phone=phone_number,
            vehicle_model=model,
            notes=str(data.get('notes') or '').strip(),
            total_qty=parsed['purchased_qty'],
            total_discount=parsed['discount'],
            total_buy_price=parsed['purchase_amount'],
            total_sell_price=parsed['total_sell_price'],
            subtotal_amount=parsed['amount'],
            payment_mode=str(data.get('payment_mode') or 'CASH').strip(),
            gst_percent=_to_float(data.get('gst_percent'), 0.0),
            extra_discount=_to_float(data.get('extra_discount'), 0.0),
            paid_amount=_to_float(data.get('paid_amount'), 0.0),
            status='Pending'
        )
        _apply_billing_totals(fitting)
        db.session.add(fitting)
        db.session.flush()
        _sync_single_item(fitting, parsed['purchased_qty'], parsed['amount'])

        # Recompute FittingStock inside the same transaction to prevent drift
        from app.routes.billing_routes import _sync_fitting_stocks
        _ensure_product_exists(parsed['particulars'], parsed['sell_price'], parsed['purchased_qty'])
        db.session.flush()
        _sync_fitting_stocks()

        db.session.commit()

        return jsonify({
            'success': True,
            'data': _serialize_fitting(fitting),
            'message': f'Fitting {fitting.fitting_no} saved successfully (Stock +{parsed["purchased_qty"]})'
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@fitting_bp.route('/<int:fitting_id>', methods=['PUT'])
def update_fitting(fitting_id):
    try:
        from app.routes.billing_routes import _sync_fitting_stocks
        _sync_fitting_stocks()
        fitting = Fitting.query.get_or_404(fitting_id)
        data = request.get_json() or {}

        old_particulars = fitting.particulars
        old_key = normalize_particulars_key(old_particulars)
        old_purchased = float(fitting.purchased_qty or fitting.quantity or 0.0)
        old_billed = float(fitting.billed_qty or 0.0) if fitting.status == 'Billed' else 0.0

        parsed, err = _extract_entry_fields(data, existing=fitting)
        if err or parsed is None:
            return jsonify({'success': False, 'message': err or 'Invalid entry fields'}), 400

        new_particulars = parsed['particulars']
        new_key = normalize_particulars_key(new_particulars)
        new_purchased = parsed['purchased_qty']

        # Transaction-safe stock adjustment when purchase entry is edited
        if old_key == new_key:
            stock = _get_or_create_stock(new_particulars, lock=True)
            delta_purchase = round(new_purchased - old_purchased, 2)
            projected_available = round(float(stock.available_qty or 0.0) + delta_purchase, 2)
            if fitting.status == 'Billed' and new_purchased < old_billed:
                # If entry is already billed and purchase qty shrinks below its own billed qty,
                # adjust billed_qty down only if projected_available < 0 or keep consistent
                excess_billed = round(old_billed - new_purchased, 2)
                if projected_available + excess_billed < 0:
                    db.session.rollback()
                    return jsonify({
                        'success': False,
                        'message': 'Cannot reduce purchased quantity below billed stock already consumed'
                    }), 400
                stock.total_purchased = round(max(0.0, float(stock.total_purchased or 0.0) + delta_purchase), 2)
                stock.total_billed = round(max(0.0, float(stock.total_billed or 0.0) - excess_billed), 2)
                stock.available_qty = round(max(0.0, projected_available + excess_billed), 2)
                stock.refresh_alert()
                fitting.billed_qty = new_purchased
            else:
                if projected_available < 0:
                    db.session.rollback()
                    return jsonify({
                        'success': False,
                        'message': f'Cannot reduce quantity to {new_purchased}; remaining stock would be negative ({projected_available})'
                    }), 400
                stock.particulars = new_particulars
                stock.total_purchased = round(max(0.0, float(stock.total_purchased or 0.0) + delta_purchase), 2)
                stock.available_qty = projected_available
                stock.refresh_alert()
        else:
            old_stock = _get_or_create_stock(old_particulars, lock=True)
            old_net = round(-old_purchased + old_billed, 2)
            if float(old_stock.available_qty or 0.0) + old_net < 0:
                db.session.rollback()
                return jsonify({
                    'success': False,
                    'message': f'Cannot rename "{old_particulars}" because its stock has already been billed'
                }), 400
            old_stock.total_purchased = round(max(0.0, float(old_stock.total_purchased or 0.0) - old_purchased), 2)
            old_stock.total_billed = round(max(0.0, float(old_stock.total_billed or 0.0) - old_billed), 2)
            old_stock.available_qty = round(max(0.0, float(old_stock.available_qty or 0.0) + old_net), 2)
            old_stock.refresh_alert()

            new_stock = _get_or_create_stock(new_particulars, lock=True)
            if float(new_stock.available_qty or 0.0) + new_purchased - old_billed < 0:
                db.session.rollback()
                return jsonify({
                    'success': False,
                    'message': f'Insufficient stock on "{new_particulars}" for billed quantity ({old_billed})'
                }), 400
            new_stock.particulars = new_particulars
            new_stock.total_purchased = round(float(new_stock.total_purchased or 0.0) + new_purchased, 2)
            new_stock.total_billed = round(float(new_stock.total_billed or 0.0) + old_billed, 2)
            new_stock.available_qty = round(float(new_stock.available_qty or 0.0) + new_purchased - old_billed, 2)
            new_stock.refresh_alert()

        if 'fitting_date' in data and data['fitting_date'] is not None:
            fitting.fitting_date = str(data['fitting_date']).strip() or fitting.fitting_date
        if 'supplier_id' in data:
            raw_sid = data.get('supplier_id')
            if raw_sid in (None, ''):
                fitting.supplier_id = None
            else:
                try:
                    fitting.supplier_id = int(raw_sid)
                except (ValueError, TypeError):
                    pass
        if 'supplier_name' in data and data['supplier_name'] is not None:
            fitting.supplier_name = str(data['supplier_name']).strip()
        if 'phone_number' in data and data['phone_number'] is not None:
            fitting.phone_number = str(data['phone_number']).strip()
        elif 'customer_phone' in data and data['customer_phone'] is not None:
            fitting.phone_number = str(data['customer_phone']).strip()
        if 'model' in data and data['model'] is not None:
            fitting.model = str(data['model']).strip()
            fitting.vehicle_model = fitting.model
        elif 'vehicle_model' in data and data['vehicle_model'] is not None:
            fitting.model = str(data['vehicle_model']).strip()
            fitting.vehicle_model = fitting.model
        if 'notes' in data and data['notes'] is not None:
            fitting.notes = str(data['notes']).strip()
        if 'customer_name' in data and data['customer_name'] is not None:
            fitting.customer_name = str(data['customer_name']).strip() or 'Walk-in Customer'
        if 'customer_phone' in data and data['customer_phone'] is not None:
            fitting.customer_phone = str(data['customer_phone']).strip()

        fitting.particulars = new_particulars
        fitting.quantity = new_purchased
        fitting.purchased_qty = new_purchased
        fitting.discount = parsed['discount']
        fitting.buy_price = parsed['buy_price']
        fitting.sell_price = parsed['sell_price']
        fitting.purchase_amount = parsed['purchase_amount']
        fitting.amount = parsed['amount']
        fitting.total_qty = new_purchased
        fitting.total_discount = parsed['discount']
        fitting.total_buy_price = parsed['purchase_amount']

        if fitting.status == 'Billed':
            active_billed_qty = float(fitting.billed_qty or new_purchased)
            fitting.selling_amount = round(max(0.0, (active_billed_qty * parsed['sell_price']) - parsed['discount']), 2)
            fitting.subtotal_amount = fitting.selling_amount
            fitting.total_sell_price = round(active_billed_qty * parsed['sell_price'], 2)
            _sync_single_item(fitting, active_billed_qty, fitting.selling_amount)
        else:
            fitting.selling_amount = parsed['amount']
            fitting.subtotal_amount = parsed['amount']
            fitting.total_sell_price = parsed['total_sell_price']
            _sync_single_item(fitting, new_purchased, parsed['amount'])

        _apply_billing_totals(fitting)
        _ensure_product_exists(new_particulars, parsed['sell_price'], new_purchased)
        db.session.flush()
        _sync_fitting_stocks()
        db.session.commit()

        return jsonify({
            'success': True,
            'data': _serialize_fitting(fitting),
            'message': f'Fitting {fitting.fitting_no} updated successfully'
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@fitting_bp.route('/<int:fitting_id>/bill', methods=['POST'])
def bill_fitting(fitting_id):
    try:
        from app.routes.billing_routes import _sync_fitting_stocks
        _sync_fitting_stocks()
        fitting = Fitting.query.get_or_404(fitting_id)
        data = request.get_json() or {}

        stock = _get_or_create_stock(fitting.particulars, lock=True)
        previous_billed = float(fitting.billed_qty or 0.0) if fitting.status == 'Billed' else 0.0
        max_billable_stock = round(float(stock.available_qty or 0.0) + previous_billed, 2)

        if max_billable_stock <= 0:
            db.session.rollback()
            return jsonify({
                'success': False,
                'message': 'Out of Stock \u2013 This product is not available for billing.'
            }), 400

        purchased_qty = _to_float(fitting.purchased_qty or fitting.quantity or fitting.total_qty, 0.0)
        raw_billing_qty = data.get('billing_qty') if 'billing_qty' in data else data.get('billed_qty')
        if raw_billing_qty is None or raw_billing_qty == '':
            billing_qty = min(purchased_qty, max_billable_stock) if fitting.status != 'Billed' else previous_billed
        else:
            billing_qty = _to_float(raw_billing_qty, 0.0)

        if billing_qty <= 0:
            db.session.rollback()
            return jsonify({'success': False, 'message': 'Billing quantity must be greater than 0'}), 400
        if billing_qty > max_billable_stock:
            db.session.rollback()
            return jsonify({
                'success': False,
                'message': f'Insufficient Stock \u2013 Only {_format_qty_label(max_billable_stock)} items are available.'
            }), 400

        # Deduct or adjust stock only by delta (prevents duplicate deduction on re-save/print)
        stock_delta = round(billing_qty - previous_billed, 2)
        new_available = round(float(stock.available_qty or 0.0) - stock_delta, 2)
        if new_available < 0:
            db.session.rollback()
            return jsonify({
                'success': False,
                'message': f'Insufficient Stock \u2013 Only {_format_qty_label(stock.available_qty)} items are available.'
            }), 400

        stock.available_qty = new_available
        stock.total_billed = round(max(0.0, float(stock.total_billed or 0.0) + stock_delta), 2)
        stock.refresh_alert()

        sell_price = max(0.0, _to_float(data.get('sell_price'), fitting.sell_price))
        discount = max(0.0, _to_float(data.get('discount'), fitting.discount))
        selling_amount = round(max(0.0, (billing_qty * sell_price) - discount), 2)

        today_str = datetime.now().strftime('%d-%m-%Y')
        fitting.bill_no = str(data.get('bill_no') or fitting.bill_no or _generate_bill_no()).strip()
        fitting.bill_date = str(data.get('bill_date') or fitting.bill_date or today_str).strip()
        fitting.payment_mode = str(data.get('payment_mode') or fitting.payment_mode or 'CASH').strip()
        fitting.gst_percent = max(0.0, _to_float(data.get('gst_percent'), fitting.gst_percent or 0.0))
        fitting.extra_discount = max(0.0, _to_float(data.get('extra_discount'), fitting.extra_discount or 0.0))

        if 'customer_name' in data and str(data['customer_name']).strip():
            fitting.customer_name = str(data['customer_name']).strip()
        if 'customer_phone' in data and data['customer_phone'] is not None:
            fitting.customer_phone = str(data['customer_phone']).strip()
        if 'vehicle_model' in data and data['vehicle_model'] is not None:
            fitting.vehicle_model = str(data['vehicle_model']).strip()

        for inv_field in [
            'company_gstin', 'copy_type', 'place_of_supply', 'reverse_charge',
            'gr_rr_no', 'transport', 'vehicle_no', 'station',
            'billed_to_address', 'billed_to_gstin',
            'shipped_to_name', 'shipped_to_address', 'shipped_to_gstin',
            'hsn_code', 'unit', 'tax_type'
        ]:
            if inv_field in data and data[inv_field] is not None:
                setattr(fitting, inv_field, str(data[inv_field]).strip())

        fitting.billed_qty = billing_qty
        fitting.sell_price = sell_price
        fitting.discount = discount
        fitting.selling_amount = selling_amount
        fitting.subtotal_amount = selling_amount
        fitting.total_discount = discount
        fitting.total_sell_price = round(billing_qty * sell_price, 2)
        fitting.status = 'Billed'

        _sync_single_item(fitting, billing_qty, selling_amount)

        if 'paid_amount' in data and data['paid_amount'] is not None and data['paid_amount'] != '':
            fitting.paid_amount = max(0.0, _to_float(data.get('paid_amount'), 0.0))
        else:
            taxable = max(0.0, round(selling_amount - fitting.extra_discount, 2))
            tax_amt = round(taxable * fitting.gst_percent / 100.0, 2)
            fitting.paid_amount = round(taxable + tax_amt, 2)

        _apply_billing_totals(fitting)
        db.session.flush()
        _sync_fitting_stocks()
        db.session.commit()

        return jsonify({
            'success': True,
            'data': _serialize_fitting(fitting),
            'message': f'Bill {fitting.bill_no} generated! Remaining stock: {stock.available_qty}'
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@fitting_bp.route('/<int:fitting_id>/cancel-bill', methods=['POST'])
def cancel_fitting_bill(fitting_id):
    try:
        fitting = Fitting.query.get_or_404(fitting_id)
        if fitting.status != 'Billed':
            return jsonify({'success': False, 'message': 'Only billed entries can be cancelled'}), 400

        stock = _get_or_create_stock(fitting.particulars, lock=True)
        restored_qty = float(fitting.billed_qty or 0.0)
        stock.available_qty = round(float(stock.available_qty or 0.0) + restored_qty, 2)
        stock.total_billed = round(max(0.0, float(stock.total_billed or 0.0) - restored_qty), 2)
        stock.refresh_alert()

        fitting.status = 'Pending'
        fitting.billed_qty = 0.0
        fitting.bill_no = ''
        fitting.bill_date = ''
        fitting.selling_amount = fitting.amount
        fitting.subtotal_amount = fitting.amount
        fitting.total_sell_price = round(float(fitting.purchased_qty or fitting.quantity or 0.0) * float(fitting.sell_price or 0.0), 2)
        fitting.tax_amount = 0.0
        fitting.extra_discount = 0.0
        fitting.grand_total = fitting.amount
        fitting.paid_amount = 0.0
        fitting.balance_amount = 0.0

        _sync_single_item(fitting, float(fitting.purchased_qty or fitting.quantity or 0.0), float(fitting.amount or 0.0))
        from app.routes.billing_routes import _sync_fitting_stocks
        db.session.flush()
        _sync_fitting_stocks()
        db.session.commit()

        return jsonify({
            'success': True,
            'data': _serialize_fitting(fitting),
            'message': f'Bill cancelled. Restored {restored_qty} to stock (Available: {stock.available_qty})'
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@fitting_bp.route('/<int:fitting_id>', methods=['DELETE'])
def delete_fitting(fitting_id):
    try:
        from app.routes.billing_routes import _sync_fitting_stocks
        fitting = Fitting.query.get_or_404(fitting_id)
        db.session.delete(fitting)
        db.session.flush()
        _sync_fitting_stocks()
        db.session.commit()
        return jsonify({
            'success': True,
            'message': 'Fitting entry deleted successfully'
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
