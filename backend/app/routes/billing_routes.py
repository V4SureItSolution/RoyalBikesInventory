from datetime import datetime
from typing import TypedDict
# pyrefly: ignore[missing-import]
from flask import Blueprint, request, jsonify
from app.extensions import db
from app.models.fitting import Fitting, FittingStock, normalize_particulars_key, compute_stock_alert
from app.models.billing import Bill, BillItem, BillPayment
from app.models.vendor import Vendor

billing_bp = Blueprint('billing', __name__, url_prefix='/api/billing')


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


def _generate_billing_id():
    year = datetime.now().year
    prefix = f"BILL-{year}-"
    existing = Bill.query.filter(Bill.billing_id.like(f"{prefix}%")).order_by(Bill.id.desc()).all()
    max_num = 0
    for row in existing:
        try:
            num = int(row.billing_id.split('-')[-1])
            if num > max_num:
                max_num = num
        except (ValueError, IndexError):
            continue
    return f"{prefix}{max_num + 1:03d}"


def _format_qty_label(val):
    num = round(float(val or 0.0), 2)
    return str(int(num)) if num == int(num) else str(num)


def _sync_fitting_stocks():
    """Recompute FittingStock totals from Fitting purchases and both Fitting & Bill confirmed sales."""
    names_by_key: dict[str, str] = {}
    purchased_by_key: dict[str, float] = {}
    billed_by_key: dict[str, float] = {}

    for f in Fitting.query.all():
        p_name = ' '.join(str(f.particulars or '').strip().split())
        key = normalize_particulars_key(p_name)
        if not key:
            continue
        if key not in names_by_key:
            names_by_key[key] = p_name
            purchased_by_key[key] = 0.0
            billed_by_key[key] = 0.0
        purchased_by_key[key] += float(f.purchased_qty if f.purchased_qty is not None else (f.quantity or 0.0))
        if f.status == 'Billed':
            billed_by_key[key] += float(f.billed_qty or 0.0)

    # Also include confirmed bills from the Billing module
    confirmed_items = (
        db.session.query(BillItem)
        .join(Bill, BillItem.bill_id == Bill.id)
        .filter(Bill.status == 'Confirmed')
        .all()
    )
    for bi in confirmed_items:
        key = normalize_particulars_key(bi.particulars_key or bi.product_name)
        if not key:
            continue
        if key not in names_by_key:
            names_by_key[key] = bi.product_name
            purchased_by_key[key] = 0.0
            billed_by_key[key] = 0.0
        billed_by_key[key] += float(bi.qty or 0.0)

    existing_stocks = {s.particulars_key: s for s in FittingStock.query.all()}
    changed = False

    for key, st in list(existing_stocks.items()):
        if key not in names_by_key:
            db.session.delete(st)
            changed = True

    for key, display_name in names_by_key.items():
        purchased = round(purchased_by_key[key], 2)
        billed = round(billed_by_key[key], 2)
        avail = max(0.0, round(purchased - billed, 2))
        st = existing_stocks.get(key)
        if not st:
            st = FittingStock(
                particulars_key=key,
                particulars=display_name,
                total_purchased=purchased,
                total_billed=billed,
                available_qty=avail,
                min_stock_level=5.0,
                stock_alert=compute_stock_alert(avail, 5.0),
            )
            db.session.add(st)
            changed = True
        else:
            new_alert = compute_stock_alert(avail, st.min_stock_level)
            if (
                round(float(st.total_purchased or 0.0), 2) != purchased
                or round(float(st.total_billed or 0.0), 2) != billed
                or round(float(st.available_qty or 0.0), 2) != avail
                or st.stock_alert != new_alert
            ):
                st.total_purchased = purchased
                st.total_billed = billed
                st.available_qty = avail
                st.stock_alert = new_alert
                changed = True

    if changed:
        db.session.flush()


class _ProductMeta(TypedDict):
    fitting_id: int
    model_name: str
    models: list[str]
    sell_price: float
    buy_price: float
    hsn_code: str


@billing_bp.route('/products', methods=['GET'])
def get_billable_fitting_products():
    """Return Fitting products with live available stock, latest sell price, and model info."""
    try:
        _sync_fitting_stocks()
        db.session.commit()

        search = request.args.get('search', '').strip().lower()
        stocks = FittingStock.query.order_by(FittingStock.particulars.asc()).all()

        # Enrich each product key with latest Fitting entry metadata (model, sell_price, buy_price, fitting_id)
        fittings_desc = Fitting.query.order_by(Fitting.id.desc()).all()
        meta_by_key: dict[str, _ProductMeta] = {}
        for f in fittings_desc:
            key = normalize_particulars_key(f.particulars)
            if not key:
                continue
            model_val = (f.model or f.vehicle_model or '').strip()
            if key not in meta_by_key:
                meta_by_key[key] = {
                    'fitting_id': f.id,
                    'model_name': model_val,
                    'models': [model_val] if model_val else [],
                    'sell_price': round(float(f.sell_price or 0.0), 2),
                    'buy_price': round(float(f.buy_price or 0.0), 2),
                    'hsn_code': f.hsn_code or '8714',
                }
            else:
                if model_val and model_val not in meta_by_key[key]['models']:
                    meta_by_key[key]['models'].append(model_val)
                if not meta_by_key[key]['sell_price'] and f.sell_price:
                    meta_by_key[key]['sell_price'] = round(float(f.sell_price), 2)

        results = []
        for st in stocks:
            meta = meta_by_key.get(st.particulars_key)
            model_name = meta['model_name'] if meta else ''
            models_all = ', '.join(meta['models']) if meta else ''
            item_payload = {
                'particulars_key': st.particulars_key,
                'product_name': st.particulars,
                'model_name': model_name,
                'models_label': models_all,
                'fitting_id': meta['fitting_id'] if meta else None,
                'sell_price': meta['sell_price'] if meta else 0.0,
                'buy_price': meta['buy_price'] if meta else 0.0,
                'hsn_code': meta['hsn_code'] if meta else '8714',
                'total_purchased': round(float(st.total_purchased or 0.0), 2),
                'total_billed': round(float(st.total_billed or 0.0), 2),
                'available_qty': round(float(st.available_qty or 0.0), 2),
                'stock_alert': st.stock_alert,
            }
            if search:
                if (
                    search not in item_payload['product_name'].lower()
                    and search not in models_all.lower()
                ):
                    continue
            results.append(item_payload)

        return jsonify({
            'success': True,
            'data': results,
            'total': len(results)
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@billing_bp.route('', methods=['GET'])
def get_bills():
    try:
        search = request.args.get('search', '').strip().lower()
        billing_id_filter = request.args.get('billing_id', '').strip().lower()
        product_filter = request.args.get('product_name', '').strip().lower()
        payment_status = request.args.get('payment_status', '').strip()
        from_date = _parse_date(request.args.get('from_date', ''))
        to_date = _parse_date(request.args.get('to_date', ''))

        bills = Bill.query.order_by(Bill.id.desc()).all()
        filtered = []
        for b in bills:
            if payment_status and payment_status.upper() != 'ALL':
                if (b.payment_status or 'Pending').lower() != payment_status.lower():
                    continue

            if from_date or to_date:
                b_date = _parse_date(b.bill_date)
                if b_date:
                    if from_date and b_date < from_date:
                        continue
                    if to_date and b_date > to_date:
                        continue

            if billing_id_filter and billing_id_filter not in (b.billing_id or '').lower():
                continue

            if product_filter:
                if not any(product_filter in (it.product_name or '').lower() for it in b.items):
                    continue

            if search:
                item_match = any(
                    search in (it.product_name or '').lower() or search in (it.model_name or '').lower()
                    for it in b.items
                )
                meta_match = (
                    search in (b.billing_id or '').lower()
                    or search in (b.vendor_name or '').lower()
                    or search in (b.payment_status or '').lower()
                )
                if not (item_match or meta_match):
                    continue

            filtered.append(b.to_dict())

        return jsonify({
            'success': True,
            'data': filtered,
            'total': len(filtered)
        }), 200
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


@billing_bp.route('/<int:bill_id>', methods=['GET'])
def get_bill(bill_id):
    bill = Bill.query.get_or_404(bill_id)
    return jsonify({'success': True, 'data': bill.to_dict()}), 200


def _validate_and_build_items(raw_items, existing_qty_by_key=None):
    """Validate bill line items against FittingStock and compute totals."""
    if not isinstance(raw_items, list) or len(raw_items) == 0:
        return None, None, 'At least one product must be added to the bill'

    existing_qty_by_key = existing_qty_by_key or {}

    # Aggregate requested quantities per product key to prevent bypassing stock via split lines
    requested_by_key = {}
    parsed_items = []
    for idx, raw in enumerate(raw_items, start=1):
        product_name = str(raw.get('product_name') or raw.get('particulars') or '').strip()
        if not product_name:
            return None, None, f'Product name is required on item #{idx}'
        key = normalize_particulars_key(product_name)
        qty = round(_to_float(raw.get('qty'), 0.0), 2)
        if qty <= 0:
            return None, None, f'Quantity must be greater than 0 for {product_name}'

        unit_price = max(0.0, round(_to_float(raw.get('unit_price') if 'unit_price' in raw else raw.get('sell_price'), 0.0), 2))
        discount = max(0.0, round(_to_float(raw.get('discount'), 0.0), 2))
        tax_percent = max(0.0, round(_to_float(raw.get('tax_percent'), 0.0), 2))

        requested_by_key[key] = round(requested_by_key.get(key, 0.0) + qty, 2)
        parsed_items.append({
            's_no': idx,
            'fitting_id': raw.get('fitting_id'),
            'particulars_key': key,
            'product_name': product_name,
            'model_name': str(raw.get('model_name') or '').strip(),
            'qty': qty,
            'unit_price': unit_price,
            'discount': discount,
            'tax_percent': tax_percent,
        })

    # Check stock availability for each product key
    for key, total_req in requested_by_key.items():
        stock = FittingStock.query.filter_by(particulars_key=key).with_for_update().first()
        current_avail = float(stock.available_qty or 0.0) if stock else 0.0
        allowed = round(current_avail + float(existing_qty_by_key.get(key, 0.0)), 2)
        if total_req > allowed:
            display_name = stock.particulars if stock else key
            return None, None, f'Insufficient stock for "{display_name}". Available: {_format_qty_label(allowed)}, Requested: {_format_qty_label(total_req)}'

    return parsed_items, requested_by_key, None


def _compute_bill_financials(parsed_items, bill_discount=0.0, bill_tax_percent=0.0):
    subtotal = 0.0
    total_item_discount = 0.0
    for item in parsed_items:
        gross = round(item['qty'] * item['unit_price'], 2)
        item_disc = min(gross, item['discount'])
        net = round(max(0.0, gross - item_disc), 2)
        item['discount'] = round(item_disc, 2)
        item_tax = round(net * item['tax_percent'] / 100.0, 2) if item['tax_percent'] > 0 else 0.0
        item['tax_amount'] = item_tax
        item['line_total'] = round(net + item_tax, 2)
        subtotal = round(subtotal + gross, 2)
        total_item_discount = round(total_item_discount + item_disc, 2)

    extra_disc = max(0.0, round(_to_float(bill_discount, 0.0), 2))
    total_discount = round(total_item_discount + extra_disc, 2)
    taxable_amount = round(max(0.0, subtotal - total_discount), 2)

    # If line-level tax wasn't specified, apply bill-level tax_percent
    line_tax_sum = round(sum(i['tax_amount'] for i in parsed_items), 2)
    tax_pct = max(0.0, round(_to_float(bill_tax_percent, 0.0), 2))
    if line_tax_sum > 0:
        tax_amount = line_tax_sum
    else:
        tax_amount = round(taxable_amount * tax_pct / 100.0, 2)

    grand_total = round(taxable_amount + tax_amount, 2)
    return {
        'subtotal': subtotal,
        'discount_amount': total_discount,
        'tax_percent': tax_pct,
        'tax_amount': tax_amount,
        'grand_total': grand_total,
    }


@billing_bp.route('', methods=['POST'])
def create_bill():
    try:
        data = request.get_json() or {}
        vendor_name = str(data.get('vendor_name') or '').strip()
        if not vendor_name:
            return jsonify({'success': False, 'message': 'Vendor selection is required'}), 400

        _sync_fitting_stocks()
        parsed_items, _, err = _validate_and_build_items(data.get('items'))
        if err or parsed_items is None:
            db.session.rollback()
            return jsonify({'success': False, 'message': err or 'Invalid bill items'}), 400

        today_str = datetime.now().strftime('%d-%m-%Y')
        bill_date = str(data.get('bill_date') or today_str).strip()
        payment_date = str(data.get('payment_date') or bill_date).strip()
        due_date = str(data.get('due_date') or '').strip()

        fin = _compute_bill_financials(
            parsed_items,
            bill_discount=data.get('discount_amount', 0.0),
            bill_tax_percent=data.get('tax_percent', 18.0),
        )

        amount_paid = max(0.0, round(_to_float(data.get('amount_paid'), 0.0), 2))
        if amount_paid > fin['grand_total']:
            db.session.rollback()
            return jsonify({
                'success': False,
                'message': f'Amount paid (₹{amount_paid:.2f}) cannot exceed total bill amount (₹{fin["grand_total"]:.2f})'
            }), 400

        vendor_obj = Vendor.query.filter(Vendor.name.ilike(vendor_name)).first()
        billing_id = str(data.get('billing_id') or '').strip() or _generate_billing_id()
        if Bill.query.filter_by(billing_id=billing_id).first():
            billing_id = _generate_billing_id()

        # Safe vendor_id: only use DB id (small int), never a JS timestamp
        raw_vendor_id = data.get('vendor_id')
        safe_vendor_id = None
        if vendor_obj:
            safe_vendor_id = vendor_obj.id
        elif raw_vendor_id is not None:
            try:
                v_int = int(raw_vendor_id)
                if 0 < v_int < 2147483647:  # MySQL INT max
                    safe_vendor_id = v_int
            except (ValueError, TypeError):
                pass

        bill = Bill(
            billing_id=billing_id,
            vendor_id=safe_vendor_id,
            vendor_name=vendor_obj.name if vendor_obj else vendor_name.upper(),
            vendor_phone=str(data.get('vendor_phone') or (vendor_obj.phone if vendor_obj else '')).strip(),
            vendor_city=str(data.get('vendor_city') or (vendor_obj.city if vendor_obj else '')).strip(),
            bill_date=bill_date,
            payment_date=payment_date,
            due_date=due_date,
            subtotal=fin['subtotal'],
            discount_amount=fin['discount_amount'],
            tax_percent=fin['tax_percent'],
            tax_amount=fin['tax_amount'],
            grand_total=fin['grand_total'],
            amount_paid=amount_paid,
            payment_remarks=str(data.get('payment_remarks') or '').strip(),
            notes=str(data.get('notes') or '').strip(),
            status='Confirmed',
        )
        bill.refresh_payment_totals()
        db.session.add(bill)
        db.session.flush()

        for item in parsed_items:
            db.session.add(BillItem(
                bill_id=bill.id,
                s_no=item['s_no'],
                fitting_id=item['fitting_id'],
                particulars_key=item['particulars_key'],
                product_name=item['product_name'],
                model_name=item['model_name'],
                qty=item['qty'],
                unit_price=item['unit_price'],
                discount=item['discount'],
                tax_percent=item['tax_percent'],
                tax_amount=item['tax_amount'],
                line_total=item['line_total'],
            ))

        if amount_paid > 0:
            db.session.add(BillPayment(
                bill_id=bill.id,
                amount=amount_paid,
                payment_date=payment_date,
                due_date=due_date,
                payment_mode=str(data.get('payment_mode') or 'CASH').strip(),
                remarks=str(data.get('payment_remarks') or 'Initial payment on bill confirmation').strip(),
            ))

        db.session.flush()
        _sync_fitting_stocks()
        db.session.commit()

        return jsonify({
            'success': True,
            'data': bill.to_dict(),
            'message': f'Bill {bill.billing_id} confirmed and saved!'
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@billing_bp.route('/<int:bill_id>', methods=['PUT'])
def update_bill(bill_id):
    try:
        bill = Bill.query.get_or_404(bill_id)
        data = request.get_json() or {}
        _sync_fitting_stocks()

        existing_qty_by_key = {}
        if bill.status == 'Confirmed':
            for it in bill.items:
                k = normalize_particulars_key(it.particulars_key or it.product_name)
                existing_qty_by_key[k] = round(existing_qty_by_key.get(k, 0.0) + float(it.qty or 0.0), 2)

        parsed_items, _, err = _validate_and_build_items(data.get('items'), existing_qty_by_key=existing_qty_by_key)
        if err or parsed_items is None:
            db.session.rollback()
            return jsonify({'success': False, 'message': err or 'Invalid bill items'}), 400

        vendor_name = str(data.get('vendor_name') or bill.vendor_name).strip()
        if not vendor_name:
            db.session.rollback()
            return jsonify({'success': False, 'message': 'Vendor selection is required'}), 400

        vendor_obj = Vendor.query.filter(Vendor.name.ilike(vendor_name)).first()

        # Safe vendor_id
        raw_vendor_id = data.get('vendor_id')
        safe_vendor_id = bill.vendor_id
        if vendor_obj:
            safe_vendor_id = vendor_obj.id
        elif raw_vendor_id is not None:
            try:
                v_int = int(raw_vendor_id)
                if 0 < v_int < 2147483647:
                    safe_vendor_id = v_int
            except (ValueError, TypeError):
                pass

        fin = _compute_bill_financials(
            parsed_items,
            bill_discount=data.get('discount_amount', 0.0),
            bill_tax_percent=data.get('tax_percent', bill.tax_percent),
        )

        if float(bill.amount_paid or 0.0) > fin['grand_total']:
            db.session.rollback()
            return jsonify({
                'success': False,
                'message': f'Total amount (₹{fin["grand_total"]:.2f}) cannot be less than already paid amount (₹{bill.amount_paid:.2f})'
            }), 400

        bill.vendor_id = safe_vendor_id
        bill.vendor_name = vendor_obj.name if vendor_obj else vendor_name.upper()
        bill.vendor_phone = str(data.get('vendor_phone') if 'vendor_phone' in data else (vendor_obj.phone if vendor_obj else bill.vendor_phone)).strip()
        bill.vendor_city = str(data.get('vendor_city') if 'vendor_city' in data else (vendor_obj.city if vendor_obj else bill.vendor_city)).strip()
        if 'bill_date' in data and data['bill_date']:
            bill.bill_date = str(data['bill_date']).strip()
        if 'payment_date' in data:
            bill.payment_date = str(data['payment_date'] or '').strip()
        if 'due_date' in data:
            bill.due_date = str(data['due_date'] or '').strip()
        if 'notes' in data:
            bill.notes = str(data['notes'] or '').strip()

        bill.subtotal = fin['subtotal']
        bill.discount_amount = fin['discount_amount']
        bill.tax_percent = fin['tax_percent']
        bill.tax_amount = fin['tax_amount']
        bill.grand_total = fin['grand_total']
        bill.status = 'Confirmed'
        bill.refresh_payment_totals()

        bill.items.clear()
        db.session.flush()
        for item in parsed_items:
            bill.items.append(BillItem(
                s_no=item['s_no'],
                fitting_id=item['fitting_id'],
                particulars_key=item['particulars_key'],
                product_name=item['product_name'],
                model_name=item['model_name'],
                qty=item['qty'],
                unit_price=item['unit_price'],
                discount=item['discount'],
                tax_percent=item['tax_percent'],
                tax_amount=item['tax_amount'],
                line_total=item['line_total'],
            ))

        db.session.flush()
        _sync_fitting_stocks()
        db.session.commit()

        return jsonify({
            'success': True,
            'data': bill.to_dict(),
            'message': f'Bill {bill.billing_id} updated successfully!'
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@billing_bp.route('/<int:bill_id>/cancel', methods=['POST'])
def cancel_bill(bill_id):
    try:
        bill = Bill.query.get_or_404(bill_id)
        if bill.status == 'Cancelled':
            return jsonify({'success': False, 'message': 'Bill is already cancelled'}), 400
        bill.status = 'Cancelled'
        db.session.flush()
        _sync_fitting_stocks()
        db.session.commit()
        return jsonify({
            'success': True,
            'data': bill.to_dict(),
            'message': f'Bill {bill.billing_id} cancelled and stock restored'
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@billing_bp.route('/<int:bill_id>', methods=['DELETE'])
def delete_bill(bill_id):
    bill = Bill.query.get(bill_id)
    if not bill:
        return jsonify({'success': False, 'message': 'Bill not found'}), 404
    try:
        db.session.delete(bill)
        db.session.flush()
        _sync_fitting_stocks()
        db.session.commit()
        return jsonify({'success': True, 'message': 'Bill deleted and stock restored'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@billing_bp.route('/<int:bill_id>/payments', methods=['POST'])
def record_bill_payment(bill_id):
    try:
        bill = Bill.query.get_or_404(bill_id)
        if bill.status == 'Cancelled':
            return jsonify({'success': False, 'message': 'Cannot record payment for a cancelled bill'}), 400

        data = request.get_json() or {}
        payment_amount = round(_to_float(data.get('amount'), 0.0), 2)
        today_str = datetime.now().strftime('%d-%m-%Y')
        payment_date = str(data.get('payment_date') or bill.payment_date or today_str).strip()
        due_date = str(data.get('due_date') if 'due_date' in data else (bill.due_date or '')).strip()
        remarks = str(data.get('remarks') if 'remarks' in data else (data.get('payment_remarks') or '')).strip()
        payment_mode = str(data.get('payment_mode') or 'CASH').strip()

        if payment_amount < 0:
            return jsonify({'success': False, 'message': 'Payment amount cannot be negative'}), 400

        pending_before = round(max(0.0, float(bill.grand_total or 0.0) - float(bill.amount_paid or 0.0)), 2)
        if payment_amount > pending_before + 0.009:
            return jsonify({
                'success': False,
                'message': f'Overpayment is not allowed. Outstanding pending balance is ₹{pending_before:.2f}'
            }), 400

        if payment_amount > 0:
            bill.amount_paid = round(float(bill.amount_paid or 0.0) + payment_amount, 2)
            db.session.add(BillPayment(
                bill_id=bill.id,
                amount=payment_amount,
                payment_date=payment_date,
                due_date=due_date,
                payment_mode=payment_mode,
                remarks=remarks,
            ))

        bill.payment_date = payment_date
        bill.due_date = due_date
        if remarks:
            bill.payment_remarks = remarks
        bill.refresh_payment_totals()
        db.session.commit()

        return jsonify({
            'success': True,
            'data': bill.to_dict(),
            'message': f'Payment updated for {bill.billing_id}. Pending: ₹{bill.pending_payment:.2f}'
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500


@billing_bp.route('/<int:bill_id>/payment-details', methods=['PUT'])
def update_bill_payment_details(bill_id):
    """Update payment tracking metadata (amount_paid, payment_date, due_date, remarks) with overpayment guard."""
    try:
        bill = Bill.query.get_or_404(bill_id)
        data = request.get_json() or {}

        if 'amount_paid' in data and data['amount_paid'] is not None and data['amount_paid'] != '':
            new_paid = round(_to_float(data.get('amount_paid'), -1.0), 2)
            if new_paid < 0:
                return jsonify({'success': False, 'message': 'Amount paid cannot be negative'}), 400
            if new_paid > float(bill.grand_total or 0.0) + 0.009:
                return jsonify({
                    'success': False,
                    'message': f'Amount paid (₹{new_paid:.2f}) cannot exceed Total Amount (₹{bill.grand_total:.2f})'
                }), 400
            diff = round(new_paid - float(bill.amount_paid or 0.0), 2)
            bill.amount_paid = new_paid
            if diff > 0:
                today_str = datetime.now().strftime('%d-%m-%Y')
                db.session.add(BillPayment(
                    bill_id=bill.id,
                    amount=diff,
                    payment_date=str(data.get('payment_date') or bill.payment_date or today_str).strip(),
                    due_date=str(data.get('due_date') or bill.due_date or '').strip(),
                    payment_mode=str(data.get('payment_mode') or 'CASH').strip(),
                    remarks=str(data.get('payment_remarks') or data.get('remarks') or 'Payment updated').strip(),
                ))

        if 'payment_date' in data:
            bill.payment_date = str(data['payment_date'] or '').strip()
        if 'due_date' in data:
            bill.due_date = str(data['due_date'] or '').strip()
        if 'payment_remarks' in data or 'remarks' in data:
            bill.payment_remarks = str(data.get('payment_remarks') if 'payment_remarks' in data else data.get('remarks') or '').strip()

        bill.refresh_payment_totals()
        db.session.commit()

        return jsonify({
            'success': True,
            'data': bill.to_dict(),
            'message': f'Payment tracking updated for {bill.billing_id}'
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
