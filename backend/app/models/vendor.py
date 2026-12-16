from datetime import datetime
from app.extensions import db


DEFAULT_VENDORS = [
    {'name': 'ROYAL ENFIELD DISTRIBUTORS', 'phone': '04443537237', 'city': 'Chennai'},
    {'name': 'HARDEEP HONDA', 'phone': '9841000001', 'city': 'Chennai'},
    {'name': 'HERO MOTOCORP DEALERS', 'phone': '9841000002', 'city': 'Chennai'},
    {'name': 'SRI MOTORS', 'phone': '9841000003', 'city': 'Chennai'},
    {'name': 'MADRAS MOTORS', 'phone': '9841000004', 'city': 'Chennai'},
    {'name': 'RNS MOTORS', 'phone': '9841000005', 'city': 'Chennai'},
]


class Vendor(db.Model):
    __tablename__ = 'vendors'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(150), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(30), nullable=True, default='')
    city = db.Column(db.String(100), nullable=True, default='')
    gstin = db.Column(db.String(40), nullable=True, default='')
    address = db.Column(db.Text, nullable=True, default='')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'phone': self.phone or '',
            'city': self.city or '',
            'gstin': self.gstin or '',
            'address': self.address or '',
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


def ensure_default_vendors():
    """Seed default vendors if the vendors table is empty."""
    try:
        if Vendor.query.count() == 0:
            for item in DEFAULT_VENDORS:
                db.session.add(Vendor(
                    name=item['name'],
                    phone=item['phone'],
                    city=item['city'],
                ))
            db.session.commit()
    except Exception:
        db.session.rollback()
