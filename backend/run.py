# run.py
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from app.extensions import db
from app.models.user import User

app = create_app()

def init_default_admin():
    with app.app_context():
        db.create_all()
        admin = User.query.filter((User.username == 'admin') | (User.email == 'admin@royalbikes.com')).first()
        if not admin:
            admin = User(username='admin', email='admin@royalbikes.com', role='admin')
            admin.set_password('admin123')
            db.session.add(admin)
            db.session.commit()
            print("Default admin user created: admin@royalbikes.com / admin123")

if __name__ == '__main__':
    init_default_admin()
    app.run(debug=True, port=5000)
