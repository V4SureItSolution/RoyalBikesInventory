import unittest
from app import create_app
from app.extensions import db


class TestBillingModule(unittest.TestCase):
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

    def test_complete_fitting_to_billing_and_payment_workflow(self):
        # 1. Add products through Fitting Entry
        f1 = self.client.post('/api/fittings', json={
            'fitting_date': '15-12-2026',
            'supplier_name': 'SRI MOTORS',
            'model': 'Royal Enfield Classic 350',
            'particulars': 'Crash Guard',
            'quantity': 20,
            'buy_price': 1000,
            'sell_price': 1500
        })
        self.assertEqual(f1.status_code, 201)

        f2 = self.client.post('/api/fittings', json={
            'fitting_date': '15-12-2026',
            'supplier_name': 'HARDEEP HONDA',
            'model': 'Honda Activa 6G',
            'particulars': 'Fog Lamp Set',
            'quantity': 10,
            'buy_price': 500,
            'sell_price': 800
        })
        self.assertEqual(f2.status_code, 201)

        # 2. Verify existing vendors & create a new vendor
        v_list = self.client.get('/api/vendors')
        self.assertEqual(v_list.status_code, 200)
        self.assertGreaterEqual(v_list.json['total'], 1)

        v_new = self.client.post('/api/vendors', json={
            'name': 'APEX BIKE ACCESSORIES',
            'phone': '9876500001',
            'city': 'Chennai'
        })
        self.assertEqual(v_new.status_code, 201)
        self.assertEqual(v_new.json['data']['name'], 'APEX BIKE ACCESSORIES')

        # 3. Search Fitting products by Model Name and Part Name
        prod_by_model = self.client.get('/api/billing/products?search=Classic%20350')
        self.assertEqual(prod_by_model.status_code, 200)
        self.assertEqual(prod_by_model.json['total'], 1)
        self.assertEqual(prod_by_model.json['data'][0]['product_name'], 'Crash Guard')
        self.assertEqual(prod_by_model.json['data'][0]['available_qty'], 20.0)

        prod_by_part = self.client.get('/api/billing/products?search=Fog%20Lamp')
        self.assertEqual(prod_by_part.status_code, 200)
        self.assertEqual(prod_by_part.json['data'][0]['available_qty'], 10.0)

        # 4. Prevent billing quantity > available stock
        over_bill = self.client.post('/api/billing', json={
            'vendor_name': 'APEX BIKE ACCESSORIES',
            'bill_date': '15-12-2026',
            'items': [{
                'product_name': 'Crash Guard',
                'model_name': 'Royal Enfield Classic 350',
                'qty': 25,
                'unit_price': 1500
            }]
        })
        self.assertEqual(over_bill.status_code, 400)

        # 5. Confirm & Save multi-product bill (Crash Guard x5, Fog Lamp Set x2)
        bill_resp = self.client.post('/api/billing', json={
            'vendor_name': 'APEX BIKE ACCESSORIES',
            'bill_date': '15-12-2026',
            'payment_date': '15-12-2026',
            'due_date': '25-12-2026',
            'discount_amount': 100,
            'tax_percent': 18,
            'amount_paid': 0,
            'items': [
                {
                    'product_name': 'Crash Guard',
                    'model_name': 'Royal Enfield Classic 350',
                    'qty': 5,
                    'unit_price': 1500
                },
                {
                    'product_name': 'Fog Lamp Set',
                    'model_name': 'Honda Activa 6G',
                    'qty': 2,
                    'unit_price': 800
                }
            ]
        })
        self.assertEqual(bill_resp.status_code, 201)
        bill = bill_resp.json['data']
        bill_id = bill['id']
        billing_code = bill['billing_id']
        # Subtotal: 5*1500 + 2*800 = 9100; Disc: 100 -> Taxable: 9000; Tax 18%: 1620; Grand: 10620
        self.assertEqual(bill['subtotal'], 9100.0)
        self.assertEqual(bill['tax_amount'], 1620.0)
        self.assertEqual(bill['grand_total'], 10620.0)
        self.assertEqual(bill['pending_payment'], 10620.0)
        self.assertEqual(bill['payment_status'], 'Pending')

        # 6. Verify automatic stock deduction in Fitting
        stocks = self.client.get('/api/fittings/stock').json['data']
        stock_map = {s['particulars']: s['available_qty'] for s in stocks}
        self.assertEqual(stock_map['Crash Guard'], 15.0)
        self.assertEqual(stock_map['Fog Lamp Set'], 8.0)

        # 7. Verify bill search by Billing ID and Product Name
        by_id = self.client.get(f'/api/billing?billing_id={billing_code}')
        self.assertEqual(by_id.json['total'], 1)
        by_prod = self.client.get('/api/billing?product_name=Crash%20Guard')
        self.assertEqual(by_prod.json['total'], 1)

        # 8. Payment Tracking: prevent overpayment, record partial & full payments
        overpay = self.client.post(f'/api/billing/{bill_id}/payments', json={'amount': 11000})
        self.assertEqual(overpay.status_code, 400)

        part_pay = self.client.post(f'/api/billing/{bill_id}/payments', json={
            'amount': 5000,
            'payment_date': '15-12-2026',
            'due_date': '25-12-2026',
            'payment_mode': 'UPI',
            'remarks': 'Advance UPI'
        })
        self.assertEqual(part_pay.status_code, 200)
        self.assertEqual(part_pay.json['data']['amount_paid'], 5000.0)
        self.assertEqual(part_pay.json['data']['pending_payment'], 5620.0)
        self.assertEqual(part_pay.json['data']['payment_status'], 'Pending')
        self.assertEqual(len(part_pay.json['data']['payments']), 1)

        full_pay = self.client.post(f'/api/billing/{bill_id}/payments', json={
            'amount': 5620,
            'payment_date': '16-12-2026',
            'remarks': 'Final settlement'
        })
        self.assertEqual(full_pay.status_code, 200)
        self.assertEqual(full_pay.json['data']['pending_payment'], 0.0)
        self.assertEqual(full_pay.json['data']['payment_status'], 'Paid')
        self.assertEqual(len(full_pay.json['data']['payments']), 2)

        # 9. Edit bill quantity (Crash Guard 5 -> 8) adjusts stock (15 -> 12) without duplicate deduction
        edit_resp = self.client.put(f'/api/billing/{bill_id}', json={
            'vendor_name': 'APEX BIKE ACCESSORIES',
            'discount_amount': 100,
            'tax_percent': 18,
            'items': [
                {
                    'product_name': 'Crash Guard',
                    'model_name': 'Royal Enfield Classic 350',
                    'qty': 8,
                    'unit_price': 1500
                },
                {
                    'product_name': 'Fog Lamp Set',
                    'model_name': 'Honda Activa 6G',
                    'qty': 2,
                    'unit_price': 800
                }
            ]
        })
        self.assertEqual(edit_resp.status_code, 200)
        stocks_after_edit = {
            s['particulars']: s['available_qty']
            for s in self.client.get('/api/fittings/stock').json['data']
        }
        self.assertEqual(stocks_after_edit['Crash Guard'], 12.0)
        self.assertEqual(stocks_after_edit['Fog Lamp Set'], 8.0)

        # 10. Cancel bill restores stock back to 20 and 10
        cancel_resp = self.client.post(f'/api/billing/{bill_id}/cancel')
        self.assertEqual(cancel_resp.status_code, 200)
        stocks_after_cancel = {
            s['particulars']: s['available_qty']
            for s in self.client.get('/api/fittings/stock').json['data']
        }
        self.assertEqual(stocks_after_cancel['Crash Guard'], 20.0)
        self.assertEqual(stocks_after_cancel['Fog Lamp Set'], 10.0)


if __name__ == '__main__':
    unittest.main()
