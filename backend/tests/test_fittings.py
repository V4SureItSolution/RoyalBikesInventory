import unittest
from app import create_app
from app.extensions import db


class TestFittings(unittest.TestCase):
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

    def test_stock_addition_deduction_edit_cancel_and_validation(self):
        # 1. Create purchase entry with qty 20 -> adds 20 to available stock
        resp = self.client.post('/api/fittings', json={
            'fitting_date': '14-12-2026',
            'supplier_name': 'SRI MOTORS',
            'phone_number': '9876543210',
            'model': 'Royal Enfield Classic 350',
            'particulars': 'Crash Guard',
            'quantity': 20,
            'discount': 0,
            'buy_price': 1000,
            'sell_price': 1500
        })
        self.assertEqual(resp.status_code, 201)
        fitting_id = resp.json['data']['id']
        self.assertEqual(resp.json['data']['available_stock'], 20.0)

        stock_resp = self.client.get('/api/fittings/stock')
        self.assertEqual(stock_resp.status_code, 200)
        self.assertEqual(stock_resp.json['data'][0]['available_qty'], 20.0)

        # 2. Prevent billing quantity > available stock (21 > 20)
        excess = self.client.post(f'/api/fittings/{fitting_id}/bill', json={
            'customer_name': 'ARUN KUMAR',
            'billing_qty': 21
        })
        self.assertEqual(excess.status_code, 400)
        # Stock must remain untouched (20)
        self.assertEqual(self.client.get('/api/fittings/stock').json['data'][0]['available_qty'], 20.0)

        # 3. Generate bill for 5 -> remaining stock must become 15
        bill1 = self.client.post(f'/api/fittings/{fitting_id}/bill', json={
            'bill_date': '14-12-2026',
            'customer_name': 'ARUN KUMAR',
            'billing_qty': 5,
            'gst_percent': 18,
            'tax_type': 'IGST',
            'hsn_code': '4016',
            'unit': 'Pcs.'
        })
        self.assertEqual(bill1.status_code, 200)
        self.assertEqual(bill1.json['data']['billed_qty'], 5.0)
        self.assertEqual(bill1.json['data']['available_stock'], 15.0)

        # 4. Re-submitting same billed qty (5) must NOT duplicate deduction
        bill_repeat = self.client.post(f'/api/fittings/{fitting_id}/bill', json={
            'customer_name': 'ARUN KUMAR',
            'billing_qty': 5,
            'gst_percent': 18
        })
        self.assertEqual(bill_repeat.status_code, 200)
        self.assertEqual(bill_repeat.json['data']['available_stock'], 15.0)

        # 5. Editing saved bill from 5 -> 8 deducts extra 3 (stock: 15 -> 12)
        bill_up = self.client.post(f'/api/fittings/{fitting_id}/bill', json={
            'customer_name': 'ARUN KUMAR',
            'billing_qty': 8,
            'gst_percent': 18
        })
        self.assertEqual(bill_up.status_code, 200)
        self.assertEqual(bill_up.json['data']['available_stock'], 12.0)

        # 6. Editing saved bill from 8 -> 3 restores 5 (stock: 12 -> 17)
        bill_down = self.client.post(f'/api/fittings/{fitting_id}/bill', json={
            'customer_name': 'ARUN KUMAR',
            'billing_qty': 3,
            'gst_percent': 18
        })
        self.assertEqual(bill_down.status_code, 200)
        self.assertEqual(bill_down.json['data']['available_stock'], 17.0)

        # 7. Cancelling saved bill restores 3 back to 20 and resets status to Pending
        cancel = self.client.post(f'/api/fittings/{fitting_id}/cancel-bill')
        self.assertEqual(cancel.status_code, 200)
        self.assertEqual(cancel.json['data']['status'], 'Pending')
        self.assertEqual(cancel.json['data']['billed_qty'], 0.0)
        self.assertEqual(cancel.json['data']['available_stock'], 20.0)

        # 8. Deleting purchase entry removes its 20 stock and cleans up zeroed stock row
        del_resp = self.client.delete(f'/api/fittings/{fitting_id}')
        self.assertEqual(del_resp.status_code, 200)
        self.assertEqual(self.client.get('/api/fittings/stock').json['total'], 0)

    def test_multi_purchase_and_edit_purchase_quantity_stock(self):
        # Two purchases for the same item accumulate available stock (10 + 10 = 20)
        r1 = self.client.post('/api/fittings', json={
            'particulars': 'Fog Lamp Set',
            'quantity': 10,
            'buy_price': 500,
            'sell_price': 800
        })
        r2 = self.client.post('/api/fittings', json={
            'particulars': 'Fog Lamp Set',
            'quantity': 10,
            'buy_price': 500,
            'sell_price': 800
        })
        self.assertEqual(r2.json['data']['available_stock'], 20.0)

        # Bill 15 against entry 1 (allowed since available stock is 20 -> remaining 5)
        b1 = self.client.post(f"/api/fittings/{r1.json['data']['id']}/bill", json={
            'customer_name': 'BALA',
            'billing_qty': 15
        })
        self.assertEqual(b1.status_code, 200)
        self.assertEqual(b1.json['data']['available_stock'], 5.0)

        # Second entry cannot bill 6 when available stock is 5
        b2_fail = self.client.post(f"/api/fittings/{r2.json['data']['id']}/bill", json={
            'customer_name': 'RAVI',
            'billing_qty': 6
        })
        self.assertEqual(b2_fail.status_code, 400)

        # Second entry can bill 5 -> remaining stock 0
        b2_ok = self.client.post(f"/api/fittings/{r2.json['data']['id']}/bill", json={
            'customer_name': 'RAVI',
            'billing_qty': 5
        })
        self.assertEqual(b2_ok.status_code, 200)
        self.assertEqual(b2_ok.json['data']['available_stock'], 0.0)

    def test_create_fitting_validation(self):
        resp = self.client.post('/api/fittings', json={'particulars': '', 'quantity': 1})
        self.assertEqual(resp.status_code, 400)
        resp2 = self.client.post('/api/fittings', json={'particulars': 'Helmet', 'quantity': 0})
        self.assertEqual(resp2.status_code, 400)


if __name__ == '__main__':
    unittest.main()
