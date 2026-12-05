import os
from datetime import datetime
from functools import wraps

import mysql.connector
from dotenv import load_dotenv
from flask import Flask, jsonify, request, session, send_from_directory, abort
from werkzeug.security import check_password_hash, generate_password_hash

load_dotenv()
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
app = Flask(__name__)
app.secret_key = os.getenv('SECRET_KEY', 'change-me')


def q(sql, args=(), one=False, commit=False):
    con = mysql.connector.connect(
        host=os.getenv('DB_HOST', 'localhost'), port=int(os.getenv('DB_PORT', '3306')),
        user=os.getenv('DB_USER', 'root'), password=os.getenv('DB_PASSWORD', ''),
        database=os.getenv('DB_NAME', 'gramtax'),
        ssl_disabled=os.getenv('DB_SSL', 'false').lower() != 'true')
    cur = con.cursor(dictionary=True)
    cur.execute(sql, args)
    if commit:
        con.commit()
        out = cur.lastrowid
    else:
        out = cur.fetchone() if one else cur.fetchall()
    cur.close()
    con.close()
    return out


def need(role):
    def deco(f):
        @wraps(f)
        def w(*a, **k):
            if session.get('role') != role:
                return jsonify(error='Please log in.'), 401
            return f(*a, **k)
        return w
    return deco


def dated(rows):
    for r in rows:
        r['date'] = r.pop('paid_at').strftime('%d %b %Y')
    return rows


PROP = ("SELECT p.id, u.name AS owner, p.address AS addr, p.type, p.area, p.area*r.rate AS tax, p.status, "
        "p.latitude AS lat, p.longitude AS lng "
        "FROM properties p JOIN users u ON u.id=p.owner_id JOIN tax_rates r ON r.type=p.type")

_geo_ready = False


def ensure_geo():
    """Adds latitude/longitude columns to an existing database (runs once)."""
    global _geo_ready
    if _geo_ready:
        return
    have = {r['c'] for r in q("SELECT COLUMN_NAME AS c FROM information_schema.COLUMNS "
                              "WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='properties'")}
    for col in ('latitude', 'longitude'):
        if col not in have:
            q("ALTER TABLE properties ADD COLUMN %s DOUBLE NULL" % col, commit=True)
    _geo_ready = True


@app.before_request
def prepare():
    if request.path.startswith('/api/'):
        ensure_geo()


# ---------- Frontend files ----------
PAGES = {'index', 'admin', 'admin-login', 'citizen', 'citizen-login'}


@app.get('/')
def home():
    return send_from_directory(ROOT, 'index.html')


@app.get('/<page>.html')
def page(page):
    if page not in PAGES:
        abort(404)
    return send_from_directory(ROOT, page + '.html')


@app.get('/css/<path:f>')
def css(f):
    return send_from_directory(os.path.join(ROOT, 'css'), f)


@app.get('/js/<path:f>')
def js(f):
    return send_from_directory(os.path.join(ROOT, 'js'), f)


# ---------- Auth ----------
@app.post('/api/login')
def login():
    d = request.get_json() or {}
    u = q("SELECT * FROM users WHERE login_id=%s AND role=%s",
          (str(d.get('id', '')).strip(), d.get('role')), one=True)
    if not u or not check_password_hash(u['password_hash'], d.get('password', '')):
        return jsonify(error='Wrong ID or password.'), 401
    session.clear()
    session.update(uid=u['id'], role=u['role'])
    return jsonify(role=u['role'], name=u['name'])


@app.post('/api/logout')
def logout():
    session.clear()
    return jsonify(ok=True)


@app.get('/api/me')
def me():
    if 'uid' not in session:
        return jsonify(error='Not logged in.'), 401
    return jsonify(q("SELECT name, login_id AS mobile, email, address, role FROM users WHERE id=%s",
                     (session['uid'],), one=True))


# ---------- Citizen ----------
@app.get('/api/citizen/properties')
@need('citizen')
def c_props():
    return jsonify(q(PROP + " WHERE p.owner_id=%s ORDER BY p.id", (session['uid'],)))


@app.get('/api/citizen/receipts')
@need('citizen')
def c_receipts():
    return jsonify(dated(q(
        "SELECT receipt_no AS no, paid_at, property_id AS pid, amount AS amt, method AS mode "
        "FROM payments WHERE user_id=%s ORDER BY id DESC", (session['uid'],))))


@app.get('/api/citizen/notifications')
@need('citizen')
def c_notes():
    rows = q("SELECT message FROM notifications WHERE user_id=%s ORDER BY id DESC", (session['uid'],))
    return jsonify([r['message'] for r in rows])


@app.post('/api/citizen/pay')
@need('citizen')
def c_pay():
    d = request.get_json() or {}
    p = q(PROP + " WHERE p.id=%s AND p.owner_id=%s", (d.get('property_id'), session['uid']), one=True)
    if not p:
        return jsonify(error='Property not found.'), 404
    if p['status'] == 'Paid':
        return jsonify(error='This property has no dues.'), 400
    no = 'RC-%d-%s' % (datetime.now().year, os.urandom(3).hex().upper())
    q("INSERT INTO payments (receipt_no,property_id,user_id,amount,method) VALUES (%s,%s,%s,%s,%s)",
      (no, p['id'], session['uid'], p['tax'], d.get('method', 'UPI')), commit=True)
    q("UPDATE properties SET status='Paid' WHERE id=%s", (p['id'],), commit=True)
    q("INSERT INTO notifications (user_id,message) VALUES (%s,%s)",
      (session['uid'], 'Receipt %s is ready to download.' % no), commit=True)
    return jsonify(receipt=no)


@app.put('/api/citizen/profile')
@need('citizen')
def c_profile():
    d = request.get_json() or {}
    q("UPDATE users SET name=%s, email=%s, address=%s WHERE id=%s",
      (d.get('name', ''), d.get('email', ''), d.get('address', ''), session['uid']), commit=True)
    return jsonify(ok=True)


# ---------- Admin ----------
@app.get('/api/admin/properties')
@need('admin')
def a_props():
    return jsonify(q(PROP + " ORDER BY p.id"))


@app.put('/api/admin/properties/<pid>/location')
@need('admin')
def a_set_location(pid):
    d = request.get_json() or {}
    try:
        lat, lng = float(d.get('lat')), float(d.get('lng'))
    except (TypeError, ValueError):
        return jsonify(error='Invalid location.'), 400
    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        return jsonify(error='Invalid location.'), 400
    q("UPDATE properties SET latitude=%s, longitude=%s WHERE id=%s", (lat, lng, pid), commit=True)
    return jsonify(ok=True)


@app.get('/api/admin/payments')
@need('admin')
def a_pays():
    return jsonify(dated(q(
        "SELECT pay.receipt_no AS no, pay.paid_at, pay.property_id AS pid, u.name AS owner, "
        "pay.amount AS amt, pay.method AS mode "
        "FROM payments pay JOIN users u ON u.id=pay.user_id ORDER BY pay.id DESC")))


@app.get('/api/admin/rates')
@need('admin')
def a_rates():
    return jsonify(q("SELECT type, rate FROM tax_rates ORDER BY rate"))


@app.put('/api/admin/rates')
@need('admin')
def a_set_rates():
    for r in request.get_json() or []:
        q("UPDATE tax_rates SET rate=%s WHERE type=%s", (max(0, int(r['rate'])), r['type']), commit=True)
    return jsonify(ok=True)


@app.post('/api/admin/reminders')
@need('admin')
def a_remind():
    pid = (request.get_json() or {}).get('property_id')
    sql = "SELECT id, owner_id FROM properties WHERE status<>'Paid'"
    dues = q(sql + " AND id=%s", (pid,)) if pid else q(sql)
    for p in dues:
        q("INSERT INTO notifications (user_id,message) VALUES (%s,%s)",
          (p['owner_id'], 'Reminder: house tax for %s is due. Please pay at the earliest.' % p['id']), commit=True)
    return jsonify(sent=len(dues))


@app.get('/api/admin/citizens')
@need('admin')
def a_citizens():
    return jsonify(q("SELECT id, name, login_id AS mobile FROM users WHERE role='citizen' ORDER BY name"))


@app.post('/api/admin/citizens')
@need('admin')
def a_add_citizen():
    d = request.get_json() or {}
    name = d.get('name', '').strip()
    mobile = d.get('mobile', '').strip()
    pw = d.get('password', '')
    if not name:
        return jsonify(error="Enter the citizen's name."), 400
    if not (mobile.isdigit() and len(mobile) == 10):
        return jsonify(error='Enter a 10-digit mobile number.'), 400
    if len(pw) < 6:
        return jsonify(error='Password must have at least 6 characters.'), 400
    if q("SELECT id FROM users WHERE login_id=%s AND role='citizen'", (mobile,), one=True):
        return jsonify(error='A citizen with this mobile number already exists.'), 400
    q("INSERT INTO users (login_id,role,name,email,address,password_hash) VALUES (%s,'citizen',%s,%s,%s,%s)",
      (mobile, name, d.get('email', '').strip(), d.get('address', '').strip(), generate_password_hash(pw)),
      commit=True)
    return jsonify(ok=True)


@app.post('/api/admin/properties')
@need('admin')
def a_add_property():
    d = request.get_json() or {}
    try:
        area = int(d.get('area', 0))
    except (TypeError, ValueError):
        area = 0
    addr = d.get('address', '').strip()
    owner = q("SELECT id FROM users WHERE id=%s AND role='citizen'", (d.get('owner_id'),), one=True)
    ptype = q("SELECT type FROM tax_rates WHERE type=%s", (d.get('type'),), one=True)
    if not owner or not ptype or not addr or area <= 0:
        return jsonify(error='Fill in owner, address, type and area.'), 400
    m = q("SELECT MAX(CAST(SUBSTRING(id,3) AS UNSIGNED)) AS m FROM properties", one=True)['m'] or 100
    pid = 'P-%d' % (m + 1)
    q("INSERT INTO properties (id,owner_id,address,type,area,status) VALUES (%s,%s,%s,%s,%s,'Due')",
      (pid, owner['id'], addr, ptype['type'], area), commit=True)
    q("INSERT INTO notifications (user_id,message) VALUES (%s,%s)",
      (owner['id'], 'A new property %s has been added to your account.' % pid), commit=True)
    return jsonify(id=pid)


if __name__ == '__main__':
    app.run(debug=True, port=5000)