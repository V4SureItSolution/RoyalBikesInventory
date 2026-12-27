from datetime import datetime
from app.extensions import db


class Supplier(db.Model):
    __tablename__ = 'suppliers'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(150), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(30), nullable=False, default='')
    contact_person = db.Column(db.String(120), nullable=True, default='')
    remarks = db.Column(db.Text, nullable=True, default='')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    model_parts = db.relationship(
        'SupplierModelPart',
        backref='supplier',
        lazy=True,
        cascade='all, delete-orphan',
        order_by='SupplierModelPart.id'
    )

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    def get_grouped_model_parts(self):
        grouped = {}
        for mp in self.model_parts:
            model_name = (mp.bike_model or '').strip()
            part_name = (mp.part_name or '').strip()
            if not model_name or not part_name:
                continue
            grouped.setdefault(model_name, []).append(part_name)
        return [
            {'bike_model': model_name, 'parts': parts}
            for model_name, parts in grouped.items()
        ]

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'phone': self.phone or '',
            'contact_person': self.contact_person or '',
            'remarks': self.remarks or '',
            'model_parts': self.get_grouped_model_parts(),
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class SupplierModelPart(db.Model):
    __tablename__ = 'supplier_model_parts'

    id = db.Column(db.Integer, primary_key=True)
    supplier_id = db.Column(
        db.Integer,
        db.ForeignKey('suppliers.id', ondelete='CASCADE'),
        nullable=False,
        index=True
    )
    bike_model = db.Column(db.String(150), nullable=False, index=True)
    part_name = db.Column(db.String(200), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    __table_args__ = (
        db.UniqueConstraint('supplier_id', 'bike_model', 'part_name', name='uq_supplier_model_part'),
    )

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    def to_dict(self):
        return {
            'id': self.id,
            'supplier_id': self.supplier_id,
            'bike_model': self.bike_model,
            'part_name': self.part_name,
        }
