from datetime import datetime
from sqlalchemy import text, inspect
from app.extensions import db


class Fitting(db.Model):
    __tablename__ = 'fittings'

    id = db.Column(db.Integer, primary_key=True)
    fitting_no = db.Column(db.String(30), unique=True, nullable=False, index=True)
    fitting_date = db.Column(db.String(20), nullable=False)

    # Purchase / Entry fields (simple form layout)
    supplier_id = db.Column(db.Integer, nullable=True, index=True)
    supplier_name = db.Column(db.String(120), nullable=False, default='', index=True)
    phone_number = db.Column(db.String(20), nullable=True)
    model = db.Column(db.String(150), nullable=True)
    particulars = db.Column(db.String(200), nullable=False, default='')
    quantity = db.Column(db.Float, nullable=False, default=1.0)
    purchased_qty = db.Column(db.Float, nullable=False, default=1.0)
    billed_qty = db.Column(db.Float, nullable=False, default=0.0)
    discount = db.Column(db.Float, nullable=False, default=0.0)
    amount = db.Column(db.Float, nullable=False, default=0.0)
    buy_price = db.Column(db.Float, nullable=False, default=0.0)
    sell_price = db.Column(db.Float, nullable=False, default=0.0)
    purchase_amount = db.Column(db.Float, nullable=False, default=0.0)
    selling_amount = db.Column(db.Float, nullable=False, default=0.0)

    # Customer / Legacy compatible fields
    customer_name = db.Column(db.String(120), nullable=False, default='Walk-in Customer', index=True)
    customer_phone = db.Column(db.String(20), nullable=True)
    vehicle_model = db.Column(db.String(150), nullable=True)
    notes = db.Column(db.Text, nullable=True)

    # Aggregated totals
    total_qty = db.Column(db.Float, default=0.0)
    total_discount = db.Column(db.Float, default=0.0)
    total_buy_price = db.Column(db.Float, default=0.0)
    total_sell_price = db.Column(db.Float, default=0.0)
    subtotal_amount = db.Column(db.Float, default=0.0)

    # Billing fields
    bill_no = db.Column(db.String(30), nullable=True, index=True)
    bill_date = db.Column(db.String(20), nullable=True)
    company_gstin = db.Column(db.String(40), nullable=True)
    copy_type = db.Column(db.String(40), default='Original Copy')
    place_of_supply = db.Column(db.String(100), default='Tamilnadu (33)')
    reverse_charge = db.Column(db.String(10), default='N')
    gr_rr_no = db.Column(db.String(60), nullable=True)
    transport = db.Column(db.String(100), nullable=True)
    vehicle_no = db.Column(db.String(60), nullable=True)
    station = db.Column(db.String(100), nullable=True)
    billed_to_address = db.Column(db.Text, nullable=True)
    billed_to_gstin = db.Column(db.String(40), nullable=True)
    shipped_to_name = db.Column(db.String(120), nullable=True)
    shipped_to_address = db.Column(db.Text, nullable=True)
    shipped_to_gstin = db.Column(db.String(40), nullable=True)
    hsn_code = db.Column(db.String(30), default='8714')
    unit = db.Column(db.String(20), default='Pcs.')
    tax_type = db.Column(db.String(20), default='IGST')
    payment_mode = db.Column(db.String(50), default='CASH')
    gst_percent = db.Column(db.Float, default=0.0)
    tax_amount = db.Column(db.Float, default=0.0)
    extra_discount = db.Column(db.Float, default=0.0)
    grand_total = db.Column(db.Float, default=0.0)
    paid_amount = db.Column(db.Float, default=0.0)
    balance_amount = db.Column(db.Float, default=0.0)
    status = db.Column(db.String(30), default='Pending')  # 'Pending' | 'Billed'

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    items = db.relationship(
        'FittingItem',
        backref='fitting',
        lazy=True,
        cascade='all, delete-orphan',
        order_by='FittingItem.s_no'
    )

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    def to_dict(self):
        first_item = self.items[0] if self.items else None
        particulars_val = self.particulars or (first_item.particulars if first_item else '')
        purchased_qty_val = (
            self.purchased_qty
            if self.purchased_qty is not None and self.purchased_qty > 0
            else (self.quantity if self.quantity else (self.total_qty or (first_item.qty if first_item else 0.0)))
        )
        buy_price_val = self.buy_price if self.buy_price else (first_item.buy_price if first_item else 0.0)
        sell_price_val = self.sell_price if self.sell_price else (first_item.sell_price if first_item else 0.0)
        discount_val = self.discount if self.discount else (self.total_discount if self.total_discount else 0.0)
        amount_val = self.amount if self.amount else (self.subtotal_amount if self.subtotal_amount else 0.0)
        purchase_amt_val = (
            self.purchase_amount
            if self.purchase_amount
            else round(float(purchased_qty_val or 0.0) * float(buy_price_val or 0.0), 2)
        )
        if self.items and len(self.items) > 1:
            total_buy_price_val = round(
                sum(float(it.qty or 0.0) * float(it.buy_price or 0.0) for it in self.items), 2
            )
            total_sell_price_val = round(
                sum(float(it.qty or 0.0) * float(it.sell_price or 0.0) for it in self.items), 2
            )
        else:
            total_buy_price_val = (
                round(float(self.total_buy_price), 2)
                if self.total_buy_price
                else purchase_amt_val
            )
            total_sell_price_val = (
                round(float(self.total_sell_price), 2)
                if self.total_sell_price
                else round(float(purchased_qty_val or 0.0) * float(sell_price_val or 0.0), 2)
            )
        billed_qty_val = (
            self.billed_qty
            if self.billed_qty is not None and self.billed_qty > 0
            else (purchased_qty_val if self.status == 'Billed' else 0.0)
        )
        selling_amt_val = (
            self.selling_amount
            if self.selling_amount
            else (self.subtotal_amount if self.status == 'Billed' else amount_val)
        )

        return {
            'id': self.id,
            'fitting_no': self.fitting_no,
            'fitting_date': self.fitting_date,
            'supplier_id': self.supplier_id,
            'supplier_name': self.supplier_name or '',
            'phone_number': self.phone_number or self.customer_phone or '',
            'model': self.model or self.vehicle_model or '',
            'particulars': particulars_val,
            'quantity': purchased_qty_val,
            'purchased_qty': purchased_qty_val,
            'billed_qty': billed_qty_val,
            'discount': discount_val,
            'amount': amount_val,
            'buy_price': buy_price_val,
            'sell_price': sell_price_val,
            'purchase_amount': purchase_amt_val,
            'selling_amount': selling_amt_val,
            'customer_name': self.customer_name or 'Walk-in Customer',
            'customer_phone': self.customer_phone or self.phone_number or '',
            'vehicle_model': self.vehicle_model or self.model or '',
            'notes': self.notes or '',
            'total_qty': purchased_qty_val,
            'total_discount': discount_val,
            'total_buy_price': total_buy_price_val,
            'total_sell_price': total_sell_price_val,
            'subtotal_amount': self.subtotal_amount if self.subtotal_amount is not None else amount_val,
            'bill_no': self.bill_no or '',
            'bill_date': self.bill_date or '',
            'company_gstin': self.company_gstin or '',
            'copy_type': self.copy_type or 'Original Copy',
            'place_of_supply': self.place_of_supply or 'Tamilnadu (33)',
            'reverse_charge': self.reverse_charge or 'N',
            'gr_rr_no': self.gr_rr_no or '',
            'transport': self.transport or '',
            'vehicle_no': self.vehicle_no or self.vehicle_model or self.model or '',
            'station': self.station or '',
            'billed_to_address': self.billed_to_address or '',
            'billed_to_gstin': self.billed_to_gstin or '',
            'shipped_to_name': self.shipped_to_name or '',
            'shipped_to_address': self.shipped_to_address or '',
            'shipped_to_gstin': self.shipped_to_gstin or '',
            'hsn_code': self.hsn_code or '8714',
            'unit': self.unit or 'Pcs.',
            'tax_type': self.tax_type or 'IGST',
            'payment_mode': self.payment_mode or 'CASH',
            'gst_percent': self.gst_percent or 0.0,
            'tax_amount': self.tax_amount or 0.0,
            'extra_discount': self.extra_discount or 0.0,
            'grand_total': self.grand_total if self.grand_total is not None else amount_val,
            'paid_amount': self.paid_amount or 0.0,
            'balance_amount': self.balance_amount or 0.0,
            'status': self.status or 'Pending',
            'items': [item.to_dict() for item in self.items],
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }


class FittingItem(db.Model):
    __tablename__ = 'fitting_items'

    id = db.Column(db.Integer, primary_key=True)
    fitting_id = db.Column(db.Integer, db.ForeignKey('fittings.id'), nullable=False, index=True)
    s_no = db.Column(db.Integer, nullable=False, default=1)
    particulars = db.Column(db.String(200), nullable=False)
    qty = db.Column(db.Float, nullable=False, default=1.0)
    disc = db.Column(db.Float, nullable=False, default=0.0)
    amount = db.Column(db.Float, nullable=False, default=0.0)
    buy_price = db.Column(db.Float, nullable=False, default=0.0)
    sell_price = db.Column(db.Float, nullable=False, default=0.0)

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    def to_dict(self):
        return {
            'id': self.id,
            'fitting_id': self.fitting_id,
            's_no': self.s_no,
            'particulars': self.particulars,
            'qty': self.qty,
            'disc': self.disc,
            'amount': self.amount,
            'buy_price': self.buy_price,
            'sell_price': self.sell_price
        }


class FittingStock(db.Model):
    __tablename__ = 'fitting_stocks'

    id = db.Column(db.Integer, primary_key=True)
    particulars_key = db.Column(db.String(200), unique=True, nullable=False, index=True)
    particulars = db.Column(db.String(200), nullable=False)
    total_purchased = db.Column(db.Float, nullable=False, default=0.0)
    total_billed = db.Column(db.Float, nullable=False, default=0.0)
    available_qty = db.Column(db.Float, nullable=False, default=0.0)
    min_stock_level = db.Column(db.Float, nullable=False, default=5.0)
    stock_alert = db.Column(db.String(20), nullable=False, default='IN_STOCK')
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    def refresh_alert(self):
        self.stock_alert = compute_stock_alert(self.available_qty, self.min_stock_level)
        return self.stock_alert

    def to_dict(self):
        avail = round(float(self.available_qty or 0.0), 2)
        min_lvl = round(float(self.min_stock_level if self.min_stock_level is not None else 5.0), 2)
        alert = compute_stock_alert(avail, min_lvl)
        return {
            'id': self.id,
            'particulars_key': self.particulars_key,
            'particulars': self.particulars,
            'total_purchased': round(float(self.total_purchased or 0.0), 2),
            'total_billed': round(float(self.total_billed or 0.0), 2),
            'available_qty': avail,
            'min_stock_level': min_lvl,
            'stock_alert': alert,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }


def compute_stock_alert(available_qty, min_stock_level=5.0):
    avail = float(available_qty or 0.0)
    min_lvl = float(min_stock_level if min_stock_level is not None else 5.0)
    if avail <= 0:
        return 'OUT_OF_STOCK'
    if avail < min_lvl:
        return 'LOW_STOCK'
    return 'IN_STOCK'


def normalize_particulars_key(name):
    return ' '.join(str(name or '').strip().upper().split())


def ensure_fitting_columns():
    """Safely add new columns to an existing SQLite fittings table without dropping data."""
    new_columns = [
        ("supplier_id", "INTEGER"),
        ("supplier_name", "VARCHAR(120) DEFAULT ''"),
        ("phone_number", "VARCHAR(20) DEFAULT ''"),
        ("model", "VARCHAR(150) DEFAULT ''"),
        ("particulars", "VARCHAR(200) DEFAULT ''"),
        ("quantity", "FLOAT DEFAULT 1.0"),
        ("purchased_qty", "FLOAT DEFAULT 1.0"),
        ("billed_qty", "FLOAT DEFAULT 0.0"),
        ("discount", "FLOAT DEFAULT 0.0"),
        ("amount", "FLOAT DEFAULT 0.0"),
        ("buy_price", "FLOAT DEFAULT 0.0"),
        ("sell_price", "FLOAT DEFAULT 0.0"),
        ("purchase_amount", "FLOAT DEFAULT 0.0"),
        ("selling_amount", "FLOAT DEFAULT 0.0"),
        ("company_gstin", "VARCHAR(40) DEFAULT ''"),
        ("copy_type", "VARCHAR(40) DEFAULT 'Original Copy'"),
        ("place_of_supply", "VARCHAR(100) DEFAULT 'Tamilnadu (33)'"),
        ("reverse_charge", "VARCHAR(10) DEFAULT 'N'"),
        ("gr_rr_no", "VARCHAR(60) DEFAULT ''"),
        ("transport", "VARCHAR(100) DEFAULT ''"),
        ("vehicle_no", "VARCHAR(60) DEFAULT ''"),
        ("station", "VARCHAR(100) DEFAULT ''"),
        ("billed_to_address", "TEXT DEFAULT ''"),
        ("billed_to_gstin", "VARCHAR(40) DEFAULT ''"),
        ("shipped_to_name", "VARCHAR(120) DEFAULT ''"),
        ("shipped_to_address", "TEXT DEFAULT ''"),
        ("shipped_to_gstin", "VARCHAR(40) DEFAULT ''"),
        ("hsn_code", "VARCHAR(30) DEFAULT '8714'"),
        ("unit", "VARCHAR(20) DEFAULT 'Pcs.'"),
        ("tax_type", "VARCHAR(20) DEFAULT 'IGST'"),
    ]
    try:
        inspector = inspect(db.engine)
        is_mysql = db.engine.dialect.name == 'mysql'
        existing = {col['name'] for col in inspector.get_columns('fittings')}
        for col_name, col_def in new_columns:
            if col_name not in existing:
                ddl_def = 'TEXT NULL' if (is_mysql and col_def.upper().startswith('TEXT ')) else col_def
                db.session.execute(text(f"ALTER TABLE fittings ADD COLUMN {col_name} {ddl_def}"))
        db.session.commit()

        # Backfill any legacy rows that predate the simple purchase columns
        legacy_rows = Fitting.query.filter((Fitting.particulars == '') | (Fitting.particulars.is_(None))).all()
        for f in legacy_rows:
            first_item = f.items[0] if f.items else None
            if first_item:
                f.particulars = first_item.particulars or ''
                f.quantity = first_item.qty or f.total_qty or 1.0
                f.purchased_qty = f.quantity
                f.buy_price = first_item.buy_price or 0.0
                f.sell_price = first_item.sell_price or 0.0
                f.discount = first_item.disc or f.total_discount or 0.0
                f.amount = first_item.amount or f.subtotal_amount or 0.0
                f.purchase_amount = round(float(f.purchased_qty) * float(f.buy_price), 2)
                f.selling_amount = f.amount
                if f.status == 'Billed':
                    f.billed_qty = f.purchased_qty
        if legacy_rows:
            db.session.commit()

        # Ensure fitting_stocks alert/threshold columns exist on existing DBs
        existing_stock_cols = {col['name'] for col in inspector.get_columns('fitting_stocks')}
        if 'min_stock_level' not in existing_stock_cols:
            db.session.execute(text("ALTER TABLE fitting_stocks ADD COLUMN min_stock_level FLOAT DEFAULT 5.0"))
        if 'stock_alert' not in existing_stock_cols:
            db.session.execute(text("ALTER TABLE fitting_stocks ADD COLUMN stock_alert VARCHAR(20) DEFAULT 'IN_STOCK'"))
        db.session.commit()

        # Sync fitting_stocks table if empty while fittings already exist
        if FittingStock.query.count() == 0 and Fitting.query.count() > 0:
            totals_by_key = {}
            for f in Fitting.query.all():
                p_name = (f.particulars or '').strip()
                key = normalize_particulars_key(p_name)
                if not key:
                    continue
                if key not in totals_by_key:
                    totals_by_key[key] = {'name': p_name, 'purchased': 0.0, 'billed': 0.0}
                totals_by_key[key]['purchased'] += float(f.purchased_qty or f.quantity or 0.0)
                if f.status == 'Billed':
                    totals_by_key[key]['billed'] += float(f.billed_qty or 0.0)
            for key, info in totals_by_key.items():
                avail = max(0.0, round(info['purchased'] - info['billed'], 2))
                db.session.add(FittingStock(
                    particulars_key=key,
                    particulars=info['name'],
                    total_purchased=round(info['purchased'], 2),
                    total_billed=round(info['billed'], 2),
                    available_qty=avail,
                    min_stock_level=5.0,
                    stock_alert=compute_stock_alert(avail, 5.0)
                ))
            db.session.commit()
        else:
            for st in FittingStock.query.all():
                st.refresh_alert()
            db.session.commit()
    except Exception:
        db.session.rollback()
