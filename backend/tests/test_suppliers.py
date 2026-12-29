import unittest
from app import create_app
from app.extensions import db


class TestSuppliers(unittest.TestCase):
    def setUp(self):
        self.app = create_app('testing')
        self.client = self.app.test_client()
        self.app_context = self.app.app_context()
        self.app_context.push()
        db.create_all()

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.app_context.pop()

    def test_supplier_crud_and_duplicate_prevention(self):
        # Missing mandatory fields
        bad_name = self.client.post('/api/suppliers', json={'phone': '9876543210'})
        self.assertEqual(bad_name.status_code, 400)

        bad_phone = self.client.post('/api/suppliers', json={'name': 'Apex Spares'})
        self.assertEqual(bad_phone.status_code, 400)

        # Create supplier
        create_resp = self.client.post('/api/suppliers', json={
            'name': 'Apex Spares',
            'phone': '9876543210',
            'contact_person': 'Ravi',
            'remarks': 'Primary crash guard supplier'
        })
        self.assertEqual(create_resp.status_code, 201)
        sup_id = create_resp.json['data']['id']
        self.assertEqual(create_resp.json['data']['name'], 'Apex Spares')

        # Prevent duplicate supplier (case-insensitive)
        dup_resp = self.client.post('/api/suppliers', json={
            'name': '  apex   spares ',
            'phone': '9111111111'
        })
        self.assertEqual(dup_resp.status_code, 409)

        # Search suppliers
        list_resp = self.client.get('/api/suppliers?search=apex')
        self.assertEqual(list_resp.status_code, 200)
        self.assertEqual(list_resp.json['total'], 1)

        # Update supplier
        upd_resp = self.client.put(f'/api/suppliers/{sup_id}', json={
            'name': 'Apex Bike Spares',
            'phone': '9876500000',
            'contact_person': 'Ravi Kumar',
            'remarks': 'Updated remarks'
        })
        self.assertEqual(upd_resp.status_code, 200)
        self.assertEqual(upd_resp.json['data']['name'], 'Apex Bike Spares')

        # Connect supplier_id with Fitting entry
        fit_resp = self.client.post('/api/fittings', json={
            'fitting_date': '27-12-2026',
            'supplier_id': sup_id,
            'supplier_name': 'Apex Bike Spares',
            'phone_number': '9876500000',
            'particulars': 'Crash Guard',
            'quantity': 5,
            'buy_price': 900,
            'sell_price': 1400
        })
        self.assertEqual(fit_resp.status_code, 201)
        self.assertEqual(fit_resp.json['data']['supplier_id'], sup_id)
        self.assertEqual(fit_resp.json['data']['supplier_name'], 'Apex Bike Spares')
        self.assertEqual(fit_resp.json['data']['phone_number'], '9876500000')

        # Delete supplier
        del_resp = self.client.delete(f'/api/suppliers/{sup_id}')
        self.assertEqual(del_resp.status_code, 200)
        self.assertEqual(self.client.get('/api/suppliers').json['total'], 0)

    def test_multiple_models_and_parts_and_existing_fitting_isolation(self):
        # Create supplier with multiple models and parts (including duplicate inputs to verify deduplication)
        resp = self.client.post('/api/suppliers', json={
            'name': 'ABC Auto Spares',
            'phone': '9988776655',
            'contact_person': 'Suresh',
            'model_parts': [
                {
                    'bike_model': 'Royal Enfield Classic 350',
                    'parts': ['Brake Shoe', 'Clutch Plate', 'Cable', 'brake shoe']
                },
                {
                    'bike_model': 'Royal Enfield Hunter 350',
                    'parts': ['Air Filter', 'Oil Filter', 'Brake Pad']
                },
                {
                    'bike_model': 'Royal Enfield Bullet 350',
                    'parts': ['Chain Sprocket', 'Clutch Cable', 'Lever']
                }
            ]
        })
        self.assertEqual(resp.status_code, 201)
        data = resp.json['data']
        sup_id = data['id']
        self.assertEqual(len(data['model_parts']), 3)
        self.assertEqual(data['model_parts'][0]['parts'], ['Brake Shoe', 'Clutch Plate', 'Cable'])

        # Save a Fitting entry referencing this supplier
        fit_resp = self.client.post('/api/fittings', json={
            'fitting_date': '27-12-2026',
            'supplier_id': sup_id,
            'supplier_name': 'ABC Auto Spares',
            'phone_number': '9988776655',
            'model': 'Royal Enfield Classic 350',
            'particulars': 'Brake Shoe',
            'quantity': 4,
            'buy_price': 450,
            'sell_price': 700
        })
        self.assertEqual(fit_resp.status_code, 201)
        fit_id = fit_resp.json['data']['id']

        # Edit supplier details and mappings -> existing fitting record must remain unchanged
        upd_resp = self.client.put(f'/api/suppliers/{sup_id}', json={
            'name': 'ABC Auto Spares Updated',
            'phone': '9000011111',
            'model_parts': [
                {
                    'bike_model': 'Royal Enfield Hunter 350',
                    'parts': ['Air Filter', 'Oil Filter']
                }
            ]
        })
        self.assertEqual(upd_resp.status_code, 200)
        self.assertEqual(len(upd_resp.json['data']['model_parts']), 1)

        fetched_fit = self.client.get(f'/api/fittings/{fit_id}').json['data']
        self.assertEqual(fetched_fit['supplier_name'], 'ABC Auto Spares')
        self.assertEqual(fetched_fit['phone_number'], '9988776655')
        self.assertEqual(fetched_fit['model'], 'Royal Enfield Classic 350')
        self.assertEqual(fetched_fit['particulars'], 'Brake Shoe')

    def test_phone_10_digit_validation_and_separate_model_parts_endpoint(self):
        # Reject < 10 digits, > 10 digits, and non-digit characters
        for bad_phone in ['12345', '12345678901', '98765abc10', '98765-4321']:
            res = self.client.post('/api/suppliers', json={
                'name': 'Test Phone Supplier',
                'phone': bad_phone
            })
            self.assertEqual(res.status_code, 400, f'Expected 400 for phone {bad_phone}')

        # Create valid supplier with 10-digit phone
        create_resp = self.client.post('/api/suppliers', json={
            'name': 'Metro Spares',
            'phone': '9876543210',
            'contact_person': 'Karthik'
        })
        self.assertEqual(create_resp.status_code, 201)
        sup_id = create_resp.json['data']['id']

        # Update via dedicated model-parts endpoint
        mp_resp = self.client.put(f'/api/suppliers/{sup_id}/model-parts', json={
            'model_parts': [
                {'bike_model': 'Honda Activa 6G', 'parts': ['Bumper', 'Side Stand']}
            ]
        })
        self.assertEqual(mp_resp.status_code, 200)
        self.assertEqual(len(mp_resp.json['data']['model_parts']), 1)

        # Updating supplier profile without model_parts preserves existing model_parts
        bad_upd = self.client.put(f'/api/suppliers/{sup_id}', json={
            'name': 'Metro Spares',
            'phone': '12345'
        })
        self.assertEqual(bad_upd.status_code, 400)

        upd_resp = self.client.put(f'/api/suppliers/{sup_id}', json={
            'name': 'Metro Spares Updated',
            'phone': '9123456789',
            'contact_person': 'Karthik R'
        })
        self.assertEqual(upd_resp.status_code, 200)
        self.assertEqual(upd_resp.json['data']['phone'], '9123456789')
        self.assertEqual(len(upd_resp.json['data']['model_parts']), 1)
