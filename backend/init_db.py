import os
import mysql.connector
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash as h

load_dotenv()
con = mysql.connector.connect(
    host=os.getenv('DB_HOST', 'localhost'),
    user=os.getenv('DB_USER', 'root'),
    password=os.getenv('DB_PASSWORD', ''))
cur = con.cursor()

sql = open(os.path.join(os.path.dirname(__file__), 'schema.sql'), encoding='utf-8').read()
for s in sql.split(';'):
    if s.strip():
        cur.execute(s)

users = [
    ('9876543210', 'citizen', 'Ramesh Patil', 'ramesh@example.com', 'Ward 3, Main Road, Belagavi', 'citizen123'),
    ('9876500001', 'citizen', 'Sunita Kamble', 'sunita@example.com', 'Ward 5, Temple Street', 'citizen123'),
    ('9876500002', 'citizen', 'Ajay Naik', 'ajay@example.com', 'Ward 2, School Road', 'citizen123'),
    ('9876500003', 'citizen', 'Mahadev Shetty', 'mahadev@example.com', 'Ward 7, Bus Stand', 'citizen123'),
    ('admin', 'admin', 'Panchayat Admin', 'admin@gramtax.in', 'Gram Panchayat Office', 'admin123'),
]
for u in users:
    cur.execute("INSERT INTO users (login_id,role,name,email,address,password_hash) VALUES (%s,%s,%s,%s,%s,%s)",
                (*u[:5], h(u[5])))

cur.executemany("INSERT INTO tax_rates VALUES (%s,%s)",
                [('Residential', 2), ('Commercial', 8), ('Industrial', 12)])

props = [
    ('P-101', '9876543210', 'Ward 3, Main Road', 'Residential', 1200, 'Due'),
    ('P-102', '9876543210', 'Ward 3, Market Lane', 'Commercial', 400, 'Paid'),
    ('P-205', '9876500001', 'Ward 5, Temple Street', 'Residential', 900, 'Due'),
    ('P-310', '9876500002', 'Ward 2, School Road', 'Residential', 1500, 'Paid'),
    ('P-411', '9876500003', 'Ward 7, Bus Stand', 'Commercial', 600, 'Pending'),
]
for p in props:
    cur.execute("INSERT INTO properties (id,owner_id,address,type,area,status) "
                "SELECT %s,id,%s,%s,%s,%s FROM users WHERE login_id=%s AND role='citizen'",
                (p[0], p[2], p[3], p[4], p[5], p[1]))

pays = [
    ('RC-2025-0891', 'P-101', '9876543210', 2300, 'Net banking', '2025-03-18 10:30:00'),
    ('RC-2026-0412', 'P-102', '9876543210', 3200, 'UPI', '2026-04-12 11:15:00'),
    ('RC-2026-0377', 'P-310', '9876500002', 3000, 'UPI', '2026-03-05 09:40:00'),
]
for r in pays:
    cur.execute("INSERT INTO payments (receipt_no,property_id,user_id,amount,method,paid_at) "
                "SELECT %s,%s,id,%s,%s,%s FROM users WHERE login_id=%s AND role='citizen'",
                (r[0], r[1], r[3], r[4], r[5], r[2]))

cur.execute("INSERT INTO notifications (user_id,message) SELECT id,%s FROM users WHERE login_id='9876543210'",
            ('Your tax for P-101 is due by 31 Dec 2026.',))

con.commit()
print('Database ready.')