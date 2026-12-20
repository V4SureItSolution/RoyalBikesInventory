from datetime import datetime
from app.extensions import db


class Bill(db.Model):
    __tablename__ = 'bills'

    id = db.Column(db.Integer, primary_key=True)
    billing_id = db.Column(db.String(30), unique=True, nullable=False, index=True)
    vendor_id = db.Column(db.Integer, nullable=True)
    vendor_name = db.Column(db.String(150), nullable=False, index=True)
    vendor_phone = db.Column(db.String(30), nullable=True, default='')
    vendor_city = db.Column(db.String(100), nullable=True, default='')

    bill_date = db.Column(db.String(20), nullable=False)
    payment_date = db.Column(db.String(20), nullable=True, default='')
    due_date = db.Column(db.String(20), nullable=True, default='')

    subtotal = db.Column(db.Float, nullable=False, default=0.0)
    discount_amount = db.Column(db.Float, nullable=False, default=0.0)
    tax_percent = db.Column(db.Float, nullable=False, default=0.0)
    tax_amount = db.Column(db.Float, nullable=False, default=0.0)
    grand_total = db.Column(db.Float, nullable=False, default=0.0)

    amount_paid = db.Column(db.Float, nullable=False, default=0.0)
    pending_payment = db.Column(db.Float, nullable=False, default=0.0)
    payment_status = db.Column(db.String(20), nullable=False, default='Pending')  # 'Paid' | 'Pending'
    payment_remarks = db.Column(db.Text, nullable=True, default='')

    status = db.Column(db.String(20), nullable=False, default='Confirmed')  # 'Confirmed' | 'Cancelled'
    notes = db.Column(db.Text, nullable=True, default='')

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    items = db.relationship(
        'BillItem',
        backref='bill',
        lazy=True,
        cascade='all, delete-orphan',
        order_by='BillItem.s_no'
    )
    payments = db.relationship(
        'BillPayment',
        backref='bill',
        lazy=True,
        cascade='all, delete-orphan',
        order_by='BillPayment.id.asc()'
    )

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    def refresh_payment_totals(self):
        total = round(float(self.grand_total or 0.0), 2)
        paid = round(max(0.0, float(self.amount_paid or 0.0)), 2)
        if paid > total:
            paid = total
        pending = round(max(0.0, total - paid), 2)
        self.amount_paid = paid
        self.pending_payment = pending
        self.payment_status = 'Paid' if pending <= 0.009 else 'Pending'

    def to_dict(self):
        resolved_vendor_name = (self.vendor_name or '').strip()
        resolved_vendor_phone = self.vendor_phone or ''
        resolved_vendor_city = self.vendor_city or ''
        if not resolved_vendor_name and self.vendor_id:
            from app.models.vendor import Vendor
            vendor_obj = Vendor.query.get(self.vendor_id)
            if vendor_obj:
                resolved_vendor_name = (vendor_obj.name or '').strip()
                resolved_vendor_phone = resolved_vendor_phone or (vendor_obj.phone or '')
                resolved_vendor_city = resolved_vendor_city or (vendor_obj.city or '')

        items_list = [item.to_dict() for item in self.items]
        total_qty = round(sum(float(i['qty']) for i in items_list), 2)
        product_summary = ', '.join(i['product_name'] for i in items_list)
        model_product_summary = ', '.join(
            f"{i['product_name']} ({i['model_name']})" if i.get('model_name') else i['product_name']
            for i in items_list
        )
        return {
            'id': self.id,
            'billing_id': self.billing_id,
            'vendor_id': self.vendor_id,
            'vendor_name': resolved_vendor_name,
            'vendor_phone': resolved_vendor_phone,
            'vendor_city': resolved_vendor_city,
            'bill_date': self.bill_date,
            'payment_date': self.payment_date or '',
            'due_date': self.due_date or '',
            'subtotal': round(float(self.subtotal or 0.0), 2),
            'discount_amount': round(float(self.discount_amount or 0.0), 2),
            'tax_percent': round(float(self.tax_percent or 0.0), 2),
            'tax_amount': round(float(self.tax_amount or 0.0), 2),
            'grand_total': round(float(self.grand_total or 0.0), 2),
            'amount_paid': round(float(self.amount_paid or 0.0), 2),
            'pending_payment': round(float(self.pending_payment or 0.0), 2),
            'payment_status': self.payment_status or 'Pending',
            'payment_remarks': self.payment_remarks or '',
            'status': self.status or 'Confirmed',
            'notes': self.notes or '',
            'total_qty': total_qty,
            'product_names': product_summary,
            'model_product_names': model_product_summary,
            'items': items_list,
            'payments': [p.to_dict() for p in self.payments],
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class BillItem(db.Model):
    __tablename__ = 'bill_items'

    id = db.Column(db.Integer, primary_key=True)
    bill_id = db.Column(db.Integer, db.ForeignKey('bills.id'), nullable=False, index=True)
    s_no = db.Column(db.Integer, nullable=False, default=1)
    fitting_id = db.Column(db.Integer, nullable=True)
    particulars_key = db.Column(db.String(200), nullable=False, index=True)
    product_name = db.Column(db.String(200), nullable=False)
    model_name = db.Column(db.String(150), nullable=True, default='')
    qty = db.Column(db.Float, nullable=False, default=1.0)
    unit_price = db.Column(db.Float, nullable=False, default=0.0)
    discount = db.Column(db.Float, nullable=False, default=0.0)
    tax_percent = db.Column(db.Float, nullable=False, default=0.0)
    tax_amount = db.Column(db.Float, nullable=False, default=0.0)
    line_total = db.Column(db.Float, nullable=False, default=0.0)

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    def to_dict(self):
        return {
            'id': self.id,
            'bill_id': self.bill_id,
            's_no': self.s_no,
            'fitting_id': self.fitting_id,
            'particulars_key': self.particulars_key,
            'product_name': self.product_name,
            'model_name': self.model_name or '',
            'qty': round(float(self.qty or 0.0), 2),
            'unit_price': round(float(self.unit_price or 0.0), 2),
            'discount': round(float(self.discount or 0.0), 2),
            'tax_percent': round(float(self.tax_percent or 0.0), 2),
            'tax_amount': round(float(self.tax_amount or 0.0), 2),
            'line_total': round(float(self.line_total or 0.0), 2),
        }


class BillPayment(db.Model):
    __tablename__ = 'bill_payments'

    id = db.Column(db.Integer, primary_key=True)
    bill_id = db.Column(db.Integer, db.ForeignKey('bills.id'), nullable=False, index=True)
    amount = db.Column(db.Float, nullable=False, default=0.0)
    payment_date = db.Column(db.String(20), nullable=False)
    due_date = db.Column(db.String(20), nullable=True, default='')
    payment_mode = db.Column(db.String(40), nullable=False, default='CASH')
    remarks = db.Column(db.Text, nullable=True, default='')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    def to_dict(self):
        return {
            'id': self.id,
            'bill_id': self.bill_id,
            'amount': round(float(self.amount or 0.0), 2),
            'payment_date': self.payment_date,
            'due_date': self.due_date or '',
            'payment_mode': self.payment_mode or 'CASH',
            'remarks': self.remarks or '',
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
