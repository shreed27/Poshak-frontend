// View-only admins can see everything but every change is refused by the database.
import { makeDb, seedUsers, asUser, ID, ITEMS, t, finish } from './harness.mjs';
const db = await makeDb(); await seedUsers(db); const as = asUser(db);
const { cust: A, cap: C, admin: M } = ID;
const V = '00000000-0000-0000-0000-0000000000f1';

// the owner adds a second admin; they sign in
let r = await as(M, 'authenticated', `select admin_add_staff('kj@x.in','admin','kj')`); t('owner adds an admin', r.ok, r.err);
await db.exec(`insert into auth.users(id,email) values ('${V}','kj@x.in')`);
r = await as(V, 'authenticated', `select claim_staff_role() role`); t('new admin signs in as admin', r.rows[0]?.role === 'admin', r.err || r.rows[0]);
r = await as(V, 'authenticated', `select my_admin_access() a`); t('new admins start VIEW-ONLY', r.rows[0]?.a === 'view', r.rows[0]?.a);
r = await as(M, 'authenticated', `select my_admin_access() a`); t('owner has FULL access', r.rows[0]?.a === 'full', r.rows[0]?.a);

// an order to look at
r = await as(A, 'authenticated', `insert into orders (order_code, customer_id, service_name, items, pickup_address, pickup_lat, pickup_lng) values ('V-1','${A}','x',$1,'a',12.9355,77.6052) returning id`, [ITEMS(4)]);
const oid = r.rows[0].id;

// ---- looking works
r = await as(V, 'authenticated', `select count(*)::int n from orders`); t('viewer sees orders', r.ok && r.rows[0].n === 1, r.err);
r = await as(V, 'authenticated', `select admin_analytics(30) a`); t('viewer sees analytics', r.ok, r.err);
r = await as(V, 'authenticated', `select * from admin_customers()`); t('viewer sees customers', r.ok, r.err);
r = await as(V, 'authenticated', `select admin_captain_balance('${C}') b`); t('viewer sees rider balances', r.ok, r.err);
r = await as(V, 'authenticated', `select * from cleaner_queue()`); t('viewer sees the laundry queue', r.ok, r.err);
r = await as(V, 'authenticated', `select count(*)::int n from staff_emails`); t('viewer sees the team list', r.ok && r.rows[0].n >= 5, r.err);

// ---- every change is refused
const blocked = [
  ['assign a delivery partner', `select admin_assign_captain('${oid}','${C}')`],
  ['change an order status', `select admin_set_status('${oid}','cancelled')`],
  ['change a price', `select admin_upsert_rate('wash-fold','Wash & Fold','kg',1,true)`],
  ['change a setting', `select admin_set_setting('min_charge','1')`],
  ['add staff', `select admin_add_staff('evil@x.in','admin')`],
  ['remove staff', `select admin_remove_staff('cap@x.in')`],
  ['credit a wallet', `select admin_wallet_adjust('${A}', 500, 'gift')`],
  ['settle a rider', `select admin_settle_captain('${C}', 'cash')`],
  ['make themselves full admin', `select admin_set_admin_access('kj@x.in', false)`],
  ['upload a partner document', `select register_partner_doc('cap@x.in','aadhaar','cap@x.in/aadhaar.jpg')`]
];
for (const [what, sql] of blocked) {
  r = await as(V, 'authenticated', sql);
  t(`viewer cannot ${what}`, !r.ok && /view-only|not allowed|cannot change your own/i.test(r.err), r.err || 'ALLOWED');
}
r = await as(V, 'authenticated', `select status from orders where id='${oid}'`); t('order untouched', r.rows[0]?.status === 'placed');

// ---- the owner controls access
r = await as(M, 'authenticated', `select admin_set_admin_access('kj@x.in', false)`); t('owner gives kj full access', r.ok, r.err);
r = await as(V, 'authenticated', `select admin_assign_captain('${oid}','${C}')`); t('kj can now assign', r.ok, r.err);
r = await as(M, 'authenticated', `select admin_set_admin_access('kj@x.in', true)`); t('owner switches kj back to view-only', r.ok, r.err);
r = await as(V, 'authenticated', `select admin_set_status('${oid}','cancelled')`); t('kj blocked again', !r.ok);
r = await as(M, 'authenticated', `select admin_set_admin_access('admin@x.in', true)`); t('nobody can change their own access', !r.ok, r.err);
r = await as(A, 'authenticated', `select admin_set_admin_access('kj@x.in', false)`); t('customers cannot change access', !r.ok);
finish();
